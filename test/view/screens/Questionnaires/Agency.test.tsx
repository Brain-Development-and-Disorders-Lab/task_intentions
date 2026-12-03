/**
 * @file Tests for the `Agency` screen.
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

test("loads and displays Agency screen", async () => {
  const props: Screens.Agency = {
    trial_number: 0,
    display: "agency",
    handler: () => {
      console.info("Selection handler called");
    },
  };
  render(<Wrapper display={"agency"} props={props} />);

  await waitFor(() => screen.queryByText("Agree"));
  expect(screen.queryByText("Agree")).not.toBeNull();
});

describe("Button input", () => {
  beforeEach(() => {
    Configuration.manipulations.useButtonInput = true;
  });

  afterEach(() => {
    Configuration.manipulations.useButtonInput = false;
  });

  test("outlines the slider while it is focused", async () => {
    render(<Wrapper display={"agency"} props={{ trial_number: 0, display: "agency", handler: () => undefined }} />);

    const slider = await screen.findByRole("slider");
    const unfocusedClass = slider.parentElement?.className;

    // `SELECT` focuses the slider, then `NEXT` increases its value by 1
    fireEvent.keyDown(document, { key: BINDINGS.SELECT });
    fireEvent.keyDown(document, { key: BINDINGS.NEXT });

    await waitFor(() => expect(slider).toHaveValue("51"));
    expect(slider.parentElement?.className).not.toEqual(unfocusedClass);
  });

  test("submits the slider value from the Continue button", async () => {
    const handler = jest.fn();
    render(<Wrapper display={"agency"} props={{ trial_number: 0, display: "agency", handler }} />);
    await screen.findByRole("slider");

    // Focus the slider, decrease it by 2, unfocus it, then move to Continue and select it
    for (const key of [BINDINGS.SELECT, BINDINGS.PREVIOUS, BINDINGS.PREVIOUS, BINDINGS.SELECT, BINDINGS.NEXT]) {
      fireEvent.keyDown(document, { key });
    }
    fireEvent.keyDown(document, { key: BINDINGS.SELECT });

    expect(handler).toHaveBeenCalledWith(48);
  });

  test("does not submit before the slider has been moved", async () => {
    const handler = jest.fn();
    render(<Wrapper display={"agency"} props={{ trial_number: 0, display: "agency", handler }} />);
    await screen.findByRole("slider");

    fireEvent.keyDown(document, { key: BINDINGS.NEXT });
    fireEvent.keyDown(document, { key: BINDINGS.SELECT });

    expect(handler).not.toHaveBeenCalled();
  });
});
