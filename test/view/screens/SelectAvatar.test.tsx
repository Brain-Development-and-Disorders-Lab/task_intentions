/**
 * @file Tests for the `SelectAvatar` screen.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import React from "react";

import { fireEvent, waitFor, screen } from "@testing-library/react";
import "@testing-library/jest-dom";

import { render } from "test/utils/functions";

// Wrapper component
import Wrapper from "src/view/components/Wrapper";

// Experiment class
import Experiment from "neurocog";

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

test("loads and displays SelectAvatar screen", async () => {
  const props: Screens.SelectAvatar = {
    trial_number: 0,
    display: "selection",
    handler: () => {
      console.info("Selection handler called");
    },
  };
  render(<Wrapper display={"selection"} props={props} />);

  await waitFor(() => screen.getByRole("heading"));
  expect(screen.getByRole("heading")).toHaveTextContent("Choose your Avatar!");
});

describe("Button input", () => {
  beforeEach(() => {
    Configuration.manipulations.useButtonInput = true;

    // Keep the state between calls, since the screen reads the selected avatar back from it
    const state = new Map<string, unknown>();
    (window["Experiment"] as RecursivePartial<Experiment>) = {
      getState: jest.fn(() => ({
        get: jest.fn((key: string) => state.get(key)),
        set: jest.fn((key: string, value: unknown) => state.set(key, value)),
      })),
    };
  });

  afterEach(() => {
    Configuration.manipulations.useButtonInput = false;
  });

  test("hides the Continue button", async () => {
    render(<Wrapper display={"selection"} props={{ trial_number: 0, display: "selection", handler: jest.fn() }} />);
    await screen.findByText("Choose your Avatar!");

    expect(screen.queryByText("Continue")).not.toBeInTheDocument();
  });

  test("moves through the avatars and confirms the selection", async () => {
    const handler = jest.fn();
    render(<Wrapper display={"selection"} props={{ trial_number: 0, display: "selection", handler }} />);
    await screen.findByText("Choose your Avatar!");

    fireEvent.keyDown(document, { key: BINDINGS.NEXT });
    fireEvent.keyDown(document, { key: BINDINGS.NEXT });
    fireEvent.keyDown(document, { key: BINDINGS.SELECT });

    expect(handler).toHaveBeenCalledWith(2);
  });

  test("wraps from the first avatar to the last", async () => {
    const handler = jest.fn();
    render(<Wrapper display={"selection"} props={{ trial_number: 0, display: "selection", handler }} />);
    await screen.findByText("Choose your Avatar!");

    fireEvent.keyDown(document, { key: BINDINGS.PREVIOUS });
    fireEvent.keyDown(document, { key: BINDINGS.SELECT });

    expect(handler).toHaveBeenCalledWith(Configuration.avatars.names.participant.length - 1);
  });
});
