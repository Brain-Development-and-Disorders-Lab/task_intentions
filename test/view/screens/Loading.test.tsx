/**
 * @file Tests for the `Loading` screen.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import React from "react";

import { act, waitFor, screen } from "@testing-library/react";
import "@testing-library/jest-dom";

import { render } from "test/utils/functions";

// Wrapper component
import Wrapper from "src/view/components/Wrapper";

// Mock jsPsych
import "jspsych";
jest.mock("jspsych");

// Mock the jsPsych wrapper library
import { Experiment } from "neurocog";
jest.mock("neurocog");

import { ModelResult, RecursivePartial, Screens } from "types";
import Compute, { ComputeError } from "src/classes/Compute";

// Experiment state and error screen, checked by the tests
const mockSet = jest.fn();
const mockInvokeError = jest.fn();

// jsPsych data, read for the model input and saved after an error
const mockLocalSave = jest.fn();

// Result of the partner model
const MODEL_RESULT: ModelResult = {
  participantParameters: [1, -0.25],
  partnerParameters: [16, 8],
  partnerChoices: [{ ppt1: 8, par1: 6, ppt2: 6, par2: 8, Ac: 1 }],
  duration: 4321,
};

// Setup the Experiment instances
beforeEach(() => {
  jest.clearAllMocks();

  // Experiment
  (window["Experiment"] as RecursivePartial<Experiment>) = {
    getState: jest.fn(() => {
      return {
        get: jest.fn((key: string) => (key === "experimentID" ? "intentions-game-test" : undefined)),
        set: mockSet,
      };
    }),
    invokeError: mockInvokeError,
  };

  // jsPsych data with no stage one trials
  (window as unknown as { jsPsych: unknown }).jsPsych = {
    data: {
      get: () => ({
        filter: () => ({ values: () => [] }),
        localSave: mockLocalSave,
      }),
    },
  };
});

afterEach(() => {
  jest.useRealTimers();
  window.electron = undefined;
});

/**
 * Replace `window.Compute` with a mock
 * @param {Partial<Compute>} methods the mocked methods
 */
const mockCompute = (methods: Partial<Record<"setup" | "runModel", jest.Mock>>) => {
  window.Compute = methods as unknown as Compute;
};

test("loads and displays Loading screen with matching type", async () => {
  const props: Screens.Loading = {
    trial_number: 0,
    display: "loading",
    state: "matchingIntentions",
    runComputeOperation: false,
    handler: (participantParameters, partnerParameters) => {
      console.info(participantParameters, partnerParameters);
    },
  };
  render(<Wrapper display={"loading"} props={props} />);

  await waitFor(() => {
    expect(screen.getByText("Finding you a partner...")).toBeInTheDocument();
  });
});

test("loads and displays Loading screen with social type", async () => {
  const props: Screens.Loading = {
    trial_number: 0,
    display: "loading",
    state: "social",
  };
  render(<Wrapper display={"loading"} props={props} />);

  await waitFor(() => {
    expect(screen.getByText("Generating relative social standing...")).toBeInTheDocument();
  });
});

test("loads and displays Loading screen with default type", async () => {
  const props: Screens.Loading = {
    trial_number: 0,
    display: "loading",
    state: "default",
  };
  render(<Wrapper display={"loading"} props={props} />);

  await waitFor(() => {
    expect(screen.getByText("Experiment Loading...")).toBeInTheDocument();
  });
});

test("loads and displays Loading screen with default type when no type specified", async () => {
  const props: Screens.Loading = {
    trial_number: 0,
    display: "loading",
    state: "default",
  };
  render(<Wrapper display={"loading"} props={props} />);

  await waitFor(() => {
    expect(screen.getByText("Experiment Loading...")).toBeInTheDocument();
  });
});

test("ends the setup screen when WebR is ready", async () => {
  mockCompute({ setup: jest.fn().mockResolvedValue(1234) });
  const handler = jest.fn();
  render(
    <Wrapper
      display={"loading"}
      props={{ trial_number: 0, display: "loading", state: "default", runComputeSetup: true, handler }}
    />
  );

  await waitFor(() => expect(handler).toHaveBeenCalledWith(false, [], [], 1234, 0));
});

test("ends the stage two matching screen after the model and the matching time", async () => {
  jest.useFakeTimers();
  const runModel = jest.fn().mockResolvedValue(MODEL_RESULT);
  mockCompute({ runModel });
  const handler = jest.fn();
  render(
    <Wrapper
      display={"loading"}
      props={{
        trial_number: 0,
        display: "loading",
        state: "matchingIntentions",
        runComputeOperation: true,
        handler,
      }}
    />
  );

  // The model has finished, but the matching time (11-16 s) has not
  await act(async () => {
    jest.advanceTimersByTime(10000);
  });
  expect(runModel).toHaveBeenCalledWith([]);
  expect(handler).not.toHaveBeenCalled();

  await act(async () => {
    jest.advanceTimersByTime(6000);
  });
  expect(mockSet).toHaveBeenCalledWith("partnerChoices", MODEL_RESULT.partnerChoices);
  expect(handler).toHaveBeenCalledWith(true, [1, -0.25], [16, 8], 0, 4321);
});

test("shows the error screen and saves the data (Electron) if the model fails", async () => {
  window.electron = {} as Window["electron"];
  const error = new ComputeError("running the model", new Error("object 'x' not found"));
  mockCompute({ runModel: jest.fn().mockRejectedValue(error) });
  const handler = jest.fn();
  render(
    <Wrapper
      display={"loading"}
      props={{
        trial_number: 0,
        display: "loading",
        state: "matchingIntentions",
        runComputeOperation: true,
        handler,
      }}
    />
  );

  await waitFor(() => expect(mockInvokeError).toHaveBeenCalledWith(error));
  expect(mockLocalSave).toHaveBeenCalledWith("csv", "intentions-game-test_data.csv");
  expect(handler).not.toHaveBeenCalled();
});
