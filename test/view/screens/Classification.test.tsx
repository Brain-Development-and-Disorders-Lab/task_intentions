/**
 * @file Tests for the `Classification` screen.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import React from "react";

import { waitFor, screen } from "@testing-library/react";
import "@testing-library/jest-dom";

import { render } from "test/utils/functions";

// Wrapper component
import Wrapper from "src/view/components/Wrapper";

import { Screens } from "types";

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
