/**
 * @file Tests for the `Handler` class.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */

import Handler from "src/classes/Handler";

import { getHandler } from "test/utils/functions";

// Mock jsPsych
import "jspsych";
jest.mock("jspsych");

// Mock the jsPsych wrapper library
import { Experiment } from "neurocog";
jest.mock("neurocog");

import { RecursivePartial } from "types";

// Setup the Experiment instances
beforeEach(() => {
  // Experiment
  (window["Experiment"] as RecursivePartial<Experiment>) = {
    getState: jest.fn(() => {
      return {
        get: jest.fn(),
        set: jest.fn(),
      };
    }),
  };
});

let handler: Handler;
beforeEach(() => {
  handler = getHandler("agency");
});

// Option handler
test("check the Option handler", async () => {
  handler.option(
    "Option 1",
    {
      options: {
        one: {
          participant: 1,
          partner: 1,
        },
        two: {
          participant: 2,
          partner: 2,
        },
      },
    },
    "Option 1"
  );

  const dataframe = handler.getDataframe();

  // Validate selected options
  expect(dataframe.playerPoints_selected).toBe(1);
  expect(dataframe.partnerPoints_selected).toBe(1);

  // Validate stored values
  expect(dataframe.playerPoints_option2).toBe(2);
  expect(dataframe.partnerPoints_option2).toBe(2);
});

// Selection handler
test("check the Selection handler", async () => {
  handler.selection(0);

  // Validate the stored selection
  expect(window.Experiment.getState).toBeCalled();
});

// Inference handler
test("check the Inference handler", async () => {
  handler.inference(1, 2);

  const dataframe = handler.getDataframe();

  // Validate the stored responses
  expect(dataframe.questionnaireResponseInferenceSelfish).toBe(1);
  expect(dataframe.questionnaireResponseInferenceHarm).toBe(2);
});

// Agency handler
test("check the Agency handler", async () => {
  handler.agency(1);

  const dataframe = handler.getDataframe();

  // Validate the stored responses
  expect(dataframe.questionnaireResponseAgency).toBe(1);
});

// Classification handler
test("check the Classification handler", async () => {
  handler.classification("Prosocial");

  const dataframe = handler.getDataframe();

  // Validate the stored responses
  expect(dataframe.questionnaireResponseClassification).toBe("Prosocial");
});

// Loading handler
describe("Loading handler", () => {
  beforeEach(() => {
    (window as unknown as { Compute: unknown }).Compute = {
      matching: { model: "alternative", agreementLower: 20, agreementUpper: 40 },
    };
  });

  test("records the parameters with the R model and its agreement window", () => {
    handler.loading(true, [1, -0.25], [16, 8], 0, 4321);

    const dataframe = handler.getDataframe();
    expect(dataframe.server_alpha_ppt).toBe(1);
    expect(dataframe.server_beta_par).toBe(8);
    expect(dataframe.matching_model).toBe("alternative");
    expect(dataframe.agreement_lower).toBe(20);
    expect(dataframe.agreement_upper).toBe(40);
    expect(dataframe.operationDuration).toBe(4321);
  });

  test("records no model without parameters", () => {
    handler.loading(false, [], [], 1234, 0);

    const dataframe = handler.getDataframe();
    expect(dataframe.matching_model).toBe("");
    expect(dataframe.agreement_lower).toBeNaN();
    expect(dataframe.setupDuration).toBe(1234);
  });
});
