/**
 * @file Tests for the `Summary` screen.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import React from "react";

import { waitFor, screen } from "@testing-library/react";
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
