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

test("outlines the slider while it is focused with button input", async () => {
  Configuration.manipulations.useButtonInput = true;
  const props: Screens.Agency = {
    trial_number: 0,
    display: "agency",
    handler: () => undefined,
  };
  render(<Wrapper display={"agency"} props={props} />);

  const slider = await screen.findByRole("slider");
  const unfocusedClass = slider.parentElement?.className;

  // `SELECT` focuses the slider, then `NEXT` increases its value by 1
  fireEvent.keyDown(document, { key: BINDINGS.SELECT });
  fireEvent.keyDown(document, { key: BINDINGS.NEXT });

  await waitFor(() => expect(slider).toHaveValue("51"));
  expect(slider.parentElement?.className).not.toEqual(unfocusedClass);

  Configuration.manipulations.useButtonInput = false;
});
