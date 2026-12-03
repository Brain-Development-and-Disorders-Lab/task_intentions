/**
 * @file Tests for the `Inference` screen.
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

test("loads and displays Inference screen", async () => {
  const props: Screens.Inference = {
    trial_number: 0,
    display: "inference",
    handler: () => {
      console.info("Selection handler called");
    },
  };
  render(<Wrapper display={"inference"} props={props} />);

  await waitFor(() => screen.queryAllByText("Totally"));
  expect(screen.queryAllByText("Totally")).not.toBeNull();
});

describe("Button input", () => {
  beforeEach(() => {
    Configuration.manipulations.useButtonInput = true;
  });

  afterEach(() => {
    Configuration.manipulations.useButtonInput = false;
  });

  test("outlines a slider while it is focused", async () => {
    render(
      <Wrapper display={"inference"} props={{ trial_number: 0, display: "inference", handler: () => undefined }} />
    );

    const [first] = await screen.findAllByRole("slider");
    const unfocusedClass = first.parentElement?.className;

    fireEvent.keyDown(document, { key: BINDINGS.SELECT });

    await waitFor(() => expect(first.parentElement?.className).not.toEqual(unfocusedClass));
  });

  test("moves each slider and submits both values", async () => {
    const handler = jest.fn();
    render(<Wrapper display={"inference"} props={{ trial_number: 0, display: "inference", handler }} />);
    const [first, second] = await screen.findAllByRole("slider");

    // First slider: focus, increase by 1, unfocus
    fireEvent.keyDown(document, { key: BINDINGS.SELECT });
    fireEvent.keyDown(document, { key: BINDINGS.NEXT });
    fireEvent.keyDown(document, { key: BINDINGS.SELECT });

    // Second slider: move to it, focus, decrease by 1, unfocus
    fireEvent.keyDown(document, { key: BINDINGS.NEXT });
    fireEvent.keyDown(document, { key: BINDINGS.SELECT });
    fireEvent.keyDown(document, { key: BINDINGS.PREVIOUS });
    fireEvent.keyDown(document, { key: BINDINGS.SELECT });

    await waitFor(() => expect(first).toHaveValue("51"));
    expect(second).toHaveValue("49");

    // Move to Continue and select it
    fireEvent.keyDown(document, { key: BINDINGS.NEXT });
    fireEvent.keyDown(document, { key: BINDINGS.SELECT });

    expect(handler).toHaveBeenCalledWith(51, 49);
  });

  test("does not submit until both sliders have been moved", async () => {
    const handler = jest.fn();
    render(<Wrapper display={"inference"} props={{ trial_number: 0, display: "inference", handler }} />);
    await screen.findAllByRole("slider");

    // Move only the first slider, then select Continue
    for (const key of [BINDINGS.SELECT, BINDINGS.NEXT, BINDINGS.SELECT, BINDINGS.NEXT, BINDINGS.NEXT]) {
      fireEvent.keyDown(document, { key });
    }
    fireEvent.keyDown(document, { key: BINDINGS.SELECT });

    expect(handler).not.toHaveBeenCalled();
  });
});
