/**
 * @file Tests for the `Summary` screen.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import React from "react";

import { fireEvent, waitFor, screen } from "@testing-library/react";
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

import { RecursivePartial, Screens } from "types";
import { Configuration } from "src/configuration";
import { BINDINGS } from "src/bindings";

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

test("loads and displays Summary screen", async () => {
  const props: Screens.Summary = {
    trial_number: 0,
    display: "summary",
    handler: () => {
      console.info("Selection handler called");
    },
  };
  render(<Wrapper display={"summary"} props={props} />);

  // Waiting for 'TextTransition' elements to have updated
  // upon first rendering the screen
  await waitFor(() => {
    expect(screen.getAllByText("0")).not.toBe(null);
  });
});

describe("Button input", () => {
  afterEach(() => {
    Configuration.manipulations.useButtonInput = false;
  });

  test("continues with `SELECT`", async () => {
    Configuration.manipulations.useButtonInput = true;
    const handler = jest.fn();
    render(<Wrapper display={"summary"} props={{ trial_number: 0, display: "summary", handler }} />);
    await screen.findByText("Summary");

    fireEvent.keyDown(document, { key: BINDINGS.SELECT });

    expect(handler).toHaveBeenCalledTimes(1);
  });

  test("ignores `SELECT` without button input", async () => {
    const handler = jest.fn();
    render(<Wrapper display={"summary"} props={{ trial_number: 0, display: "summary", handler }} />);
    await screen.findByText("Summary");

    fireEvent.keyDown(document, { key: BINDINGS.SELECT });

    expect(handler).not.toHaveBeenCalled();
  });
});
