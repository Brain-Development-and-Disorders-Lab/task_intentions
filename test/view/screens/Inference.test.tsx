/**
 * @file Tests for the `Inference` screen.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import React from "react";

import { waitFor, screen } from "@testing-library/react";
import "@testing-library/jest-dom";

import { render } from "test/utils/functions";

// Wrapper component
import Wrapper from "src/view/components/Wrapper";

import { Screens } from "types";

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
