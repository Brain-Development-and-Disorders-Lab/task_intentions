/**
 * @file Tests for the `Character` component.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */

import { waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";

import React from "react";

import { render } from "test/utils/functions";

// Character component
import Character from "src/view/components/Character";

test("loads and displays Character component", async () => {
  const { container } = render(
    <Character
      size={128}
      name="a"
      state="a"
      setState={() => {
        return;
      }}
    />
  );

  await waitFor(() => expect(container.querySelector("svg")).toBeInTheDocument());
});
