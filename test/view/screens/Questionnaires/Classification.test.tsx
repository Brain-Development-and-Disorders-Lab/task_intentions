/**
 * @file Tests for the `Classification` screen.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import React from "react";

import { fireEvent, waitFor, screen } from "@testing-library/react";
import "@testing-library/jest-dom";

import { render } from "test/utils/functions";

// Wrapper component
import Wrapper from "src/view/components/Wrapper";

import { Screens } from "types";
import { Configuration } from "src/configuration";
import { BINDINGS } from "src/bindings";

test("loads and displays Classification screen", async () => {
  const props: Screens.Classification = {
    trial_number: 0,
    display: "classification",
    handler: () => {
      console.info("Selection handler called");
    },
  };
  render(<Wrapper display={"classification"} props={props} />);

  await waitFor(() => screen.queryAllByPlaceholderText("Please select"));
  expect(screen.queryAllByPlaceholderText("Please select")).not.toBeNull();
});

describe("Button input", () => {
  beforeEach(() => {
    Configuration.manipulations.useButtonInput = true;
  });

  afterEach(() => {
    Configuration.manipulations.useButtonInput = false;
  });

  test("selects an answer and submits it", async () => {
    const handler = jest.fn();
    render(<Wrapper display={"classification"} props={{ trial_number: 0, display: "classification", handler }} />);
    await screen.findAllByRole("radio");

    // Focus the answers; the first key selects the first answer, the second moves to the next
    fireEvent.keyDown(document, { key: BINDINGS.SELECT });
    fireEvent.keyDown(document, { key: BINDINGS.NEXT });
    fireEvent.keyDown(document, { key: BINDINGS.NEXT });
    await waitFor(() => expect(screen.getByLabelText("To stop me from earning money")).toBeChecked());

    // Unfocus the answers, move to Continue and select it
    fireEvent.keyDown(document, { key: BINDINGS.SELECT });
    fireEvent.keyDown(document, { key: BINDINGS.NEXT });
    fireEvent.keyDown(document, { key: BINDINGS.SELECT });

    expect(handler).toHaveBeenCalledWith("To stop me from earning money");
  });

  test("does not submit before an answer is selected", async () => {
    const handler = jest.fn();
    render(<Wrapper display={"classification"} props={{ trial_number: 0, display: "classification", handler }} />);
    await screen.findAllByRole("radio");

    fireEvent.keyDown(document, { key: BINDINGS.NEXT });
    fireEvent.keyDown(document, { key: BINDINGS.SELECT });

    expect(handler).not.toHaveBeenCalled();
  });
});
