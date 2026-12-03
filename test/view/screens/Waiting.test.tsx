/**
 * @file Tests for the `Waiting` screen.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import React from "react";

import { fireEvent, screen } from "@testing-library/react";
import "@testing-library/jest-dom";

import { render } from "test/utils/functions";

// Wrapper component
import Wrapper from "src/view/components/Wrapper";

import { Screens } from "types";
import { BINDINGS } from "src/bindings";

/**
 * Create the props of a `Waiting` screen
 * @param {Screens.Waiting["mode"]} mode the key the screen waits for
 * @param {function(): void} handler called when the screen continues
 * @return {Screens.Waiting} the props
 */
const createWaitingProps = (mode: Screens.Waiting["mode"], handler: () => void): Screens.Waiting => ({
  trial_number: 0,
  display: "waiting",
  mode,
  handler,
});

test("facilitator mode continues on the `CONTINUE` key only", async () => {
  const handler = jest.fn();
  render(<Wrapper display={"waiting"} props={createWaitingProps("facilitator", handler)} />);
  await screen.findByText("Pausing for a brief break");
  expect(screen.getByText(`Facilitator: Press "${BINDINGS.CONTINUE}" to continue.`)).toBeInTheDocument();

  fireEvent.keyDown(window, { key: BINDINGS.SIGNAL });
  expect(handler).not.toHaveBeenCalled();

  fireEvent.keyDown(window, { key: BINDINGS.CONTINUE });
  expect(handler).toHaveBeenCalledTimes(1);
});

test("MRI mode continues on the `SIGNAL` key only", async () => {
  const handler = jest.fn();
  render(<Wrapper display={"waiting"} props={createWaitingProps("mri", handler)} />);
  await screen.findByText("The next section will begin soon");

  fireEvent.keyDown(window, { key: BINDINGS.CONTINUE });
  expect(handler).not.toHaveBeenCalled();

  fireEvent.keyDown(window, { key: BINDINGS.SIGNAL });
  expect(handler).toHaveBeenCalledTimes(1);
});
