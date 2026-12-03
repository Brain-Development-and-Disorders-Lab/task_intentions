/**
 * @file Tests for the `End` screen.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import React from "react";

import { screen } from "@testing-library/react";
import "@testing-library/jest-dom";

import { render } from "test/utils/functions";

import End from "src/view/screens/End";

afterEach(() => {
  window.electron = undefined;
  document.body.innerHTML = "";
});

test("tells the participant they will be redirected", () => {
  render(<End />);

  expect(screen.getByText("Thank you for participating in this research.")).toBeInTheDocument();
  expect(screen.getByText("You will be redirected in 5 seconds.")).toBeInTheDocument();
});

test("does not mention a redirect in Electron", () => {
  window.electron = {} as Window["electron"];
  render(<End />);

  expect(screen.getByText("Thank you for participating in this research.")).toBeInTheDocument();
  expect(screen.queryByText(/redirected/)).not.toBeInTheDocument();
});
