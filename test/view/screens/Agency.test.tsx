/**
 * @file Tests for the `Agency` screen.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import React from "react";

import { waitFor, screen } from "@testing-library/react";
import "@testing-library/jest-dom";

import { render } from "test/utils/functions";

// Wrapper component
import Wrapper from "src/view/components/Wrapper";

import { Screens } from "types";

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
