/**
 * @file Tests that `electron/config.default.json` matches `src/configuration.ts`, and that
 * `loadConfig` in `electron/config.js` accepts and rejects the right `config.json` files. The
 * defaults file defines which settings `config.json` may contain.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import fs from "fs";
import os from "os";
import path from "path";
import { Configuration } from "src/configuration";
import { BINDINGS } from "src/bindings";
import { AGREEMENT_LIMITS, resolveAgreementWindow } from "src/classes/Compute";

// `src/classes/Compute` creates WebR only when a `Compute` is created, but imports it
jest.mock("webr");

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { AGREEMENT_LIMITS: ELECTRON_AGREEMENT_LIMITS, loadConfig } = require("../../electron/config");

const defaults = JSON.parse(fs.readFileSync(path.join(__dirname, "../../electron/config.default.json"), "utf8"));

/**
 * Map each setting name to the type of its value
 * @param {Record<string, unknown>} settings collection of settings
 * @return {Record<string, string>}
 */
const typesOf = (settings: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(settings).map(([key, value]) => [key, typeof value]));

describe("Electron config.default.json", () => {
  it("contains only the 'manipulations', 'features' and 'bindings' sections", () => {
    expect(Object.keys(defaults).sort()).toEqual(["bindings", "features", "manipulations"]);
  });

  it("lists every manipulation, with the same types", () => {
    expect(typesOf(defaults.manipulations)).toEqual(typesOf(Configuration.manipulations));
  });

  it("lists only features that exist, with the same types", () => {
    const featureTypes = typesOf(Configuration.features);
    const expected = Object.fromEntries(Object.keys(defaults.features).map(key => [key, featureTypes[key]]));
    expect(typesOf(defaults.features)).toEqual(expected);
  });

  it("lists every key binding, with the same keys", () => {
    expect(defaults.bindings).toEqual(BINDINGS);
  });
});

describe("Electron loadConfig", () => {
  let directory: string;
  let configPath: string;

  /**
   * Write `config.json` to the test directory
   * @param {unknown} contents the contents, written as JSON
   */
  const writeConfig = (contents: unknown) => fs.writeFileSync(configPath, JSON.stringify(contents));

  beforeEach(() => {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), "intentions-config-"));
    configPath = path.join(directory, "config.json");
  });

  afterEach(() => {
    fs.rmSync(directory, { recursive: true, force: true });
  });

  it("creates config.json from the defaults if missing", () => {
    expect(loadConfig(configPath)).toEqual(defaults);
    expect(JSON.parse(fs.readFileSync(configPath, "utf8"))).toEqual(defaults);
  });

  it("overrides the defaults with the given settings", () => {
    writeConfig({ manipulations: { partner: "test", requireID: true } });
    const config = loadConfig(configPath);
    expect(config.manipulations).toEqual({ ...defaults.manipulations, partner: "test", requireID: true });
    expect(config.features).toEqual(defaults.features);
    expect(config.bindings).toEqual(defaults.bindings);
  });

  it("overrides only the given key bindings", () => {
    writeConfig({ bindings: { SIGNAL: "t" } });
    expect(loadConfig(configPath).bindings).toEqual({ ...defaults.bindings, SIGNAL: "t" });
  });

  it.each([
    [{ settings: {} }, 'Unknown section "settings"'],
    [{ manipulations: [] }, '"manipulations" must be an object'],
    [{ manipulations: { useOfflinePackages: true } }, 'Unknown setting "manipulations.useOfflinePackages"'],
    [{ manipulations: { requireID: "true" } }, '"manipulations.requireID" must be a boolean'],
    [{ manipulations: { partner: "Test" } }, '"manipulations.partner" must be one of: "default", "test"'],
    [{ bindings: [] }, '"bindings" must be an object'],
    [{ bindings: { TRIGGER: "t" } }, 'Unknown setting "bindings.TRIGGER"'],
    [{ bindings: { SIGNAL: 5 } }, '"bindings.SIGNAL" must be a string'],
    [{ bindings: { SIGNAL: "" } }, '"bindings.SIGNAL" must be a single character'],
    [{ bindings: { PREVIOUS: "ArrowLeft" } }, '"bindings.PREVIOUS" must be a single character'],
    [{ bindings: { SIGNAL: "2" } }, '"bindings.NEXT" and "bindings.SIGNAL" are both "2"'],
    [{ manipulations: { partnerSimilarityLower: "30" } }, '"manipulations.partnerSimilarityLower" must be a number'],
    [
      { manipulations: { useAlternativeMatching: true, partnerSimilarityLower: 10 } },
      '"manipulations.partnerSimilarityLower" and "manipulations.partnerSimilarityUpper" (10-50) must be within 20-80',
    ],
    [
      { manipulations: { useAlternativeMatching: true, partnerSimilarityUpper: 85 } },
      '"manipulations.partnerSimilarityLower" and "manipulations.partnerSimilarityUpper" (30-85) must be within 20-80',
    ],
    [
      { manipulations: { useAlternativeMatching: true, partnerSimilarityLower: 50, partnerSimilarityUpper: 40 } },
      '"manipulations.partnerSimilarityLower" (50) must be below "manipulations.partnerSimilarityUpper" (40)',
    ],
  ])("rejects %j", (contents, message) => {
    writeConfig(contents);
    expect(() => loadConfig(configPath)).toThrow(message);
  });

  it("accepts a partner similarity range within 20-80 with useAlternativeMatching", () => {
    const manipulations = { useAlternativeMatching: true, partnerSimilarityLower: 20, partnerSimilarityUpper: 80 };
    writeConfig({ manipulations });
    expect(loadConfig(configPath).manipulations).toEqual({ ...defaults.manipulations, ...manipulations });
  });

  it("does not check the partner similarity range without useAlternativeMatching, as it is not used", () => {
    const manipulations = { partnerSimilarityLower: 10, partnerSimilarityUpper: 90 };
    writeConfig({ manipulations });
    expect(loadConfig(configPath).manipulations).toEqual({ ...defaults.manipulations, ...manipulations });
  });
});

describe("Electron partner similarity range", () => {
  let directory: string;
  let configPath: string;

  beforeEach(() => {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), "intentions-config-"));
    configPath = path.join(directory, "config.json");
  });

  afterEach(() => {
    fs.rmSync(directory, { recursive: true, force: true });
  });

  it("has the same limits as the partner model", () => {
    expect(ELECTRON_AGREEMENT_LIMITS).toEqual(AGREEMENT_LIMITS);
  });

  // The desktop app should accept exactly the ranges that `resolveAgreementWindow` accepts
  it.each([
    [30, 50],
    [20, 80],
    [35.5, 45],
    [40, 40],
    [50, 40],
    [19.9, 50],
    [30, 80.1],
    [10, 90],
  ])("accepts %d-%d only if the partner model does", (lower, upper) => {
    fs.writeFileSync(
      configPath,
      JSON.stringify({
        manipulations: { useAlternativeMatching: true, partnerSimilarityLower: lower, partnerSimilarityUpper: upper },
      })
    );
    const acceptedByModel = (() => {
      try {
        resolveAgreementWindow({ lower, upper });
        return true;
      } catch {
        return false;
      }
    })();

    if (acceptedByModel) {
      expect(() => loadConfig(configPath)).not.toThrow();
    } else {
      expect(() => loadConfig(configPath)).toThrow();
    }
  });
});
