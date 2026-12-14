/**
 * @file Tests for the `Compute` class, with WebR mocked: the WebR setup steps, the model run, the
 * checks on the model result, the time limits, and the errors reported for each step; then the
 * alternative model, its agreement window, and the options read from the manipulations.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import Compute, {
  ComputeError,
  getComputeOptions,
  resolveAgreementWindow,
  shouldUseOfflinePackages,
} from "src/classes/Compute";
import consola from "consola";
import type { ModelInput } from "types";

// Mock WebR
import { WebR } from "webr";
jest.mock("webr");

// Mock consola, including the `LogLevel` read by `src/configuration`
jest.mock("consola", () => ({
  LogLevel: { Verbose: 0, Error: 1 },
  start: jest.fn(),
  success: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  info: jest.fn(),
  debug: jest.fn(),
}));

// The R packages checked after installation
const REQUIRED_PACKAGES = ["matlab", "jsonlite", "doParallel", "dplyr", "logger"];

// Time limit of each step, in ms
const TIME_LIMIT = 3 * 60 * 1000;

// Stage one choices passed to the model
const CHOICES: ModelInput[] = [{ ID: "NA", Trial: 1, ppt1: 6, par1: 6, ppt2: 10, par2: 6, Ac: 2, Phase: 1 }];

/**
 * Create the value returned by `toJs` for the list returned by `model_wrapper`
 * @param {object} overrides values to replace
 * @return {object} the list: participant parameters, partner parameters, and partner choices
 */
const modelOutput = ({
  participant = [1, -0.25],
  partner = ["16 8"],
  ac = [1, 2],
}: {
  participant?: unknown[];
  partner?: unknown[];
  ac?: unknown[];
} = {}) => ({
  values: [
    { values: participant },
    { values: partner },
    {
      values: [
        { values: [8, 6].slice(0, ac.length) }, // ppt1
        { values: [6, 8].slice(0, ac.length) }, // par1
        { values: [6, 8].slice(0, ac.length) }, // ppt2
        { values: [8, 6].slice(0, ac.length) }, // par2
        { values: ac }, // Ac
      ],
    },
  ],
});

// Mock WebR instance, reset before each test
const webR = {
  init: jest.fn(),
  installPackages: jest.fn(),
  evalRVoid: jest.fn(),
  evalRBoolean: jest.fn(),
  evalR: jest.fn(),
  destroy: jest.fn(),
};
(WebR as jest.MockedClass<typeof WebR>).mockImplementation(() => webR as unknown as WebR);

/**
 * Run as in Electron, which uses the offline packages, or as on Gorilla, which uses the CDN
 * @param {boolean} isElectron whether to define `window.electron`
 */
const setElectron = (isElectron: boolean) => {
  window.electron = isElectron ? ({} as Window["electron"]) : undefined;
};

beforeEach(() => {
  jest.clearAllMocks();
  webR.init.mockResolvedValue(undefined);
  webR.installPackages.mockResolvedValue(undefined);
  webR.evalRVoid.mockResolvedValue(undefined);
  webR.evalRBoolean.mockResolvedValue(true);
  webR.evalR.mockResolvedValue({ toJs: jest.fn().mockResolvedValue(modelOutput()) });
  webR.destroy.mockResolvedValue(undefined);
});

afterEach(() => {
  setElectron(false);
  jest.useRealTimers();
});

describe("shouldUseOfflinePackages", () => {
  test("is true in Electron", () => {
    setElectron(true);
    expect(shouldUseOfflinePackages()).toBe(true);
  });

  test("is false outside Electron and the development server", () => {
    expect(shouldUseOfflinePackages()).toBe(false);
  });
});

describe("constructor", () => {
  test("loads WebR from the build in Electron", () => {
    setElectron(true);
    new Compute();
    expect(WebR).toHaveBeenCalledWith({
      repoUrl: new URL("packages", document.baseURI).href,
      baseUrl: new URL("webr/", document.baseURI).href,
    });
  });

  test("loads WebR from the CDN outside Electron", () => {
    new Compute();
    expect(WebR).toHaveBeenCalledWith({});
  });
});

describe("setup", () => {
  test("installs the offline packages, checks them, then loads the model script", async () => {
    setElectron(true);
    const duration = await new Compute().setup();

    expect(webR.init).toHaveBeenCalledTimes(1);
    expect(webR.installPackages).not.toHaveBeenCalled();
    expect(webR.evalRVoid).toHaveBeenCalledTimes(2);
    expect(webR.evalRVoid.mock.calls[0][0]).toContain('webr::install("matlab")');
    expect(webR.evalRVoid.mock.calls[1][0]).toContain("model_wrapper <- function");
    for (const name of REQUIRED_PACKAGES) {
      expect(webR.evalRBoolean).toHaveBeenCalledWith(`requireNamespace("${name}", quietly = TRUE)`);
    }
    expect(duration).toBeGreaterThanOrEqual(0);
  });

  test("installs the packages from the CDN outside Electron", async () => {
    await new Compute().setup();

    expect(webR.installPackages).toHaveBeenCalledWith(REQUIRED_PACKAGES);
    expect(webR.evalRVoid).toHaveBeenCalledTimes(1);
  });

  test("sets up WebR only once", async () => {
    const compute = new Compute();
    const first = compute.setup();
    const second = compute.setup();

    expect(second).toBe(first);
    await first;
    expect(webR.init).toHaveBeenCalledTimes(1);
  });

  test.each([
    ["starting WebR", () => webR.init.mockRejectedValue(new Error("worker failed"))],
    ["installing the R packages", () => webR.installPackages.mockRejectedValue(new Error("network error"))],
    ["loading the model script", () => webR.evalRVoid.mockRejectedValue(new Error("syntax error"))],
  ])("reports a failure while %s", async (step, fail) => {
    fail();
    const setup = new Compute().setup();

    await expect(setup).rejects.toThrow(ComputeError);
    await expect(setup).rejects.toThrow(`The partner model failed while ${step}`);
  });

  test("reports a failure to install the offline packages", async () => {
    setElectron(true);
    webR.evalRVoid.mockRejectedValueOnce(new Error("repository not found"));

    await expect(new Compute().setup()).rejects.toThrow(
      "The partner model failed while installing the R packages: repository not found"
    );
    expect(webR.evalRVoid).toHaveBeenCalledTimes(1);
  });

  test("reports a package that was not installed", async () => {
    webR.evalRBoolean.mockImplementation(async (code: string) => !code.includes('"dplyr"'));

    await expect(new Compute().setup()).rejects.toThrow(
      "The partner model failed while checking the R packages: R package 'dplyr' is not installed"
    );
    expect(webR.evalRVoid).not.toHaveBeenCalled();
  });

  test("reports a setup that stalls", async () => {
    jest.useFakeTimers();
    webR.init.mockReturnValue(new Promise(() => undefined));
    const setup = new Compute().setup();

    jest.advanceTimersByTime(TIME_LIMIT);
    await expect(setup).rejects.toThrow(
      "The partner model failed while starting WebR: did not finish within 180 seconds"
    );
  });
});

describe("runModel", () => {
  test("passes the choices to the model and returns its result", async () => {
    const result = await new Compute().runModel(CHOICES);

    expect(webR.evalR).toHaveBeenCalledWith("model_wrapper(fromJSON(choices))", {
      env: { choices: JSON.stringify(CHOICES) },
    });
    expect(webR.destroy).toHaveBeenCalledTimes(1);
    expect(result.participantParameters).toEqual([1, -0.25]);
    expect(result.partnerParameters).toEqual([16, 8]);
    expect(result.partnerChoices).toEqual([
      { ppt1: 8, par1: 6, ppt2: 6, par2: 8, Ac: 1 },
      { ppt1: 6, par1: 8, ppt2: 8, par2: 6, Ac: 2 },
    ]);
    expect(result.duration).toBeGreaterThanOrEqual(0);
  });

  test("waits for the setup before running", async () => {
    let finishInit: () => void = () => undefined;
    webR.init.mockReturnValue(new Promise<void>(resolve => (finishInit = resolve)));
    const compute = new Compute();
    compute.setup();
    const model = compute.runModel(CHOICES);

    await Promise.resolve();
    expect(webR.evalR).not.toHaveBeenCalled();

    finishInit();
    await model;
    expect(webR.evalR).toHaveBeenCalledTimes(1);
  });

  test("runs the model only once", async () => {
    const compute = new Compute();
    const first = compute.runModel(CHOICES);

    expect(compute.runModel([])).toBe(first);
    await first;
    expect(webR.evalR).toHaveBeenCalledTimes(1);
  });

  test("reports a failed setup", async () => {
    webR.init.mockRejectedValue(new Error("worker failed"));

    await expect(new Compute().runModel(CHOICES)).rejects.toThrow("while starting WebR: worker failed");
    expect(webR.evalR).not.toHaveBeenCalled();
  });

  test("reports an R error", async () => {
    webR.evalR.mockRejectedValue(new Error("object 'x' not found"));

    await expect(new Compute().runModel(CHOICES)).rejects.toThrow(
      "The partner model failed while running the model: object 'x' not found"
    );
  });

  test("reports a model that stalls", async () => {
    const compute = new Compute();
    await compute.setup();
    jest.useFakeTimers();
    webR.evalR.mockReturnValue(new Promise(() => undefined));
    const model = compute.runModel(CHOICES);

    // Let `runModel` pass the completed setup and start the model
    await Promise.resolve();
    await Promise.resolve();
    jest.advanceTimersByTime(TIME_LIMIT);
    await expect(model).rejects.toThrow("while running the model: did not finish within 180 seconds");
  });

  test.each([
    ["participant parameters that are not two numbers", { participant: [1] }, "invalid participant parameters"],
    ["partner parameters that are not two numbers", { partner: ["16 x"] }, "invalid partner parameters"],
    ["no partner choices", { ac: [] }, "no partner choices"],
    ["a partner choice that is not 1 or 2", { ac: [1, 3] }, "invalid partner choice 2"],
  ])("rejects a result with %s", async (_description, output, message) => {
    webR.evalR.mockResolvedValue({ toJs: jest.fn().mockResolvedValue(modelOutput(output)) });

    await expect(new Compute().runModel(CHOICES)).rejects.toThrow(
      `The partner model failed while reading the model result: ${message}`
    );
  });
});

describe("original model", () => {
  test("is used unless the alternative is given", async () => {
    const compute = new Compute();
    await compute.runModel(CHOICES);

    expect(compute.model).toBe("original");
    expect(webR.evalRVoid.mock.calls[0][0]).toContain("model_wrapper <- function(participant_responses) {");
    expect(webR.evalRVoid.mock.calls[0][0]).not.toContain("precan_probs");
    expect(compute.matching).toEqual({ model: "original", agreementLower: NaN, agreementUpper: NaN });
  });

  test("ignores an agreement window", async () => {
    await new Compute({ model: "original", agreementWindow: { lower: 10, upper: 90 } }).runModel(CHOICES);

    expect(webR.evalR).toHaveBeenCalledWith("model_wrapper(fromJSON(choices))", {
      env: { choices: JSON.stringify(CHOICES) },
    });
  });
});

describe("alternative model", () => {
  test("loads the alternative script only", async () => {
    const compute = new Compute({ model: "alternative" });
    await compute.setup();

    expect(compute.model).toBe("alternative");
    const script = webR.evalRVoid.mock.calls[0][0];
    expect(script).toContain("model_wrapper <- function(participant_responses, lower = 0.3, upper = 0.5)");
    expect(script).toContain("precan_probs <- partner_probabilities(precan_df)");
    expect(script.match(/model_wrapper <- function/g)).toHaveLength(1);
  });

  test("passes the default window, 30-50%, to the model as proportions", async () => {
    const compute = new Compute({ model: "alternative" });
    const result = await compute.runModel(CHOICES);

    expect(webR.evalR).toHaveBeenCalledWith("model_wrapper(fromJSON(choices), lower, upper)", {
      env: { choices: JSON.stringify(CHOICES), lower: 0.3, upper: 0.5 },
    });
    expect(result.partnerParameters).toEqual([16, 8]);
    expect(compute.matching).toEqual({ model: "alternative", agreementLower: 30, agreementUpper: 50 });
  });

  test("passes a median window to the model as proportions", async () => {
    const compute = new Compute({ model: "alternative", agreementWindow: { median: 60, width: 5 } });
    await compute.runModel(CHOICES);

    expect(webR.evalR).toHaveBeenCalledWith("model_wrapper(fromJSON(choices), lower, upper)", {
      env: { choices: JSON.stringify(CHOICES), lower: 0.55, upper: 0.65 },
    });
    expect(compute.matching).toEqual({ model: "alternative", agreementLower: 55, agreementUpper: 65 });
  });

  test.each([
    [{ lower: 10, upper: 50 }, "agreement window 10-50% must be within 20-80%"],
    [{ lower: 50, upper: 40 }, "agreement range must have lower below upper, not 50-40"],
    [{ lower: NaN, upper: 50 }, "agreement range must have lower below upper, not NaN-50"],
    [{ median: 45 }, "agreement median must be in steps of 10, not 45"],
    [{ median: 40, width: 0 }, "agreement width must be above 0, not 0"],
    [{ median: 80 }, "agreement window 70-90% must be within 20-80%"],
  ])("rejects %j before starting WebR", async (agreementWindow, message) => {
    const compute = new Compute({ model: "alternative", agreementWindow });

    await expect(compute.setup()).rejects.toThrow(
      `The partner model failed while checking the agreement window: ${message}`
    );
    expect(webR.init).not.toHaveBeenCalled();
    expect(compute.matching).toEqual({ model: "alternative", agreementLower: NaN, agreementUpper: NaN });
  });
});

describe("resolveAgreementWindow", () => {
  test.each([
    [
      { lower: 30, upper: 50 },
      { lower: 0.3, upper: 0.5 },
    ],
    [
      { lower: 20, upper: 80 },
      { lower: 0.2, upper: 0.8 },
    ],
    [{ median: 40 }, { lower: 0.3, upper: 0.5 }],
    [
      { median: 40, width: 5 },
      { lower: 0.35, upper: 0.45 },
    ],
  ])("converts %j to %j", (agreementWindow, proportions) => {
    expect(resolveAgreementWindow(agreementWindow)).toEqual(proportions);
  });
});

describe("getComputeOptions", () => {
  test.each([true, "true", " TRUE "])(
    "uses the alternative model and the range when useAlternativeMatching is %j",
    value => {
      expect(
        getComputeOptions({ useAlternativeMatching: value, partnerSimilarityLower: 20, partnerSimilarityUpper: 40 })
      ).toEqual({ model: "alternative", agreementWindow: { lower: 20, upper: 40 } });
    }
  );

  test("converts a range given as text, as on Gorilla", () => {
    expect(
      getComputeOptions({ useAlternativeMatching: "true", partnerSimilarityLower: "35", partnerSimilarityUpper: "45" })
    ).toEqual({ model: "alternative", agreementWindow: { lower: 35, upper: 45 } });
  });

  test("passes an invalid range on, to fail in setup", () => {
    expect(
      getComputeOptions({ useAlternativeMatching: true, partnerSimilarityLower: "", partnerSimilarityUpper: "abc" })
    ).toEqual({ model: "alternative", agreementWindow: { lower: 0, upper: NaN } });
  });

  test.each([false, "false", ""])("uses the original model when useAlternativeMatching is %j", value => {
    expect(
      getComputeOptions({ useAlternativeMatching: value, partnerSimilarityLower: 30, partnerSimilarityUpper: 50 })
    ).toEqual({ model: "original" });
    expect(consola.warn).not.toHaveBeenCalled();
  });

  test("warns that a range is ignored without useAlternativeMatching", () => {
    expect(
      getComputeOptions({ useAlternativeMatching: false, partnerSimilarityLower: "20", partnerSimilarityUpper: 40 })
    ).toEqual({ model: "original" });
    expect(consola.warn).toHaveBeenCalledWith(
      "partnerSimilarityLower and partnerSimilarityUpper (20-40) are ignored, as useAlternativeMatching is false"
    );
  });
});
