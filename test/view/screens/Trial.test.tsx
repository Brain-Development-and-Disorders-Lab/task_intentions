/**
 * @file Tests for the `Trial` screen.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import React from "react";

import { fireEvent, waitFor, screen } from "@testing-library/react";
import "@testing-library/jest-dom";

import { render } from "test/utils/functions";

// Wrapper component
import Wrapper from "src/view/components/Wrapper";

// Mock jsPsych
import "jspsych";
jest.mock("jspsych");

// Mock the jsPsych wrapper library
import { Experiment } from "neurocog";
jest.mock("neurocog");

import { Display, RecursivePartial, Screens } from "types";
import { Configuration } from "src/configuration";
import { BINDINGS } from "src/bindings";

// Mock the Configuration
jest.mock("src/configuration", () => ({
  Configuration: {
    avatars: {
      names: {
        participant: ["a", "b", "c", "d", "e", "f"],
        partner: ["a", "b", "c"],
      },
      colours: ["#92A1C6", "#146A7C", "#F0AB3D", "#C271B4", "#C20D90"],
      variant: "beam",
    },
    manipulations: {
      enableStatusPhaseOne: false,
      enableStatusPhaseTwo: false,
      enableStatusPhaseThree: false,
      isPartnerHighStatusPhaseOne: false,
      isPartnerHighStatusPhaseTwo: false,
      isPartnerHighStatusPhaseThree: false,
    },
    features: {
      enableTutorialOverlay: false,
    },
    statusDisplay: {
      low: 55,
      high: 80,
      variance: 2,
    },
  },
}));

// Setup the Experiment instances
beforeEach(() => {
  // Experiment
  (window["Experiment"] as RecursivePartial<Experiment>) = {
    getState: jest.fn(() => {
      return {
        get: jest.fn().mockReturnValue(0), // Default avatar index
        set: jest.fn(),
      };
    }),
  };
});

test("loads and displays Trial screen", async () => {
  const props: Screens.Trial = {
    trial_number: 0,
    display: "playerChoice",
    isPractice: false,
    options: {
      one: {
        participant: 1,
        partner: 2,
      },
      two: {
        participant: 2,
        partner: 1,
      },
    },
    answer: "Option 1",
    handler: (selection: string) => {
      console.info(`Selected:`, selection);
    },
  };
  render(<Wrapper display={"playerChoice"} props={props} />);

  // Waiting for 'TextTransition' elements to have updated
  // upon first rendering the screen
  await waitFor(() => {
    expect(screen.getAllByText("You")).not.toBe(null);
  });
});

// Helper function to create trial props
const createTrialProps = (display: Display, isPractice = false): Screens.Trial => ({
  trial_number: 0,
  display,
  isPractice,
  options: {
    one: {
      participant: 1,
      partner: 2,
    },
    two: {
      participant: 2,
      partner: 1,
    },
  },
  answer: "Option 1",
  handler: (selection: string) => {
    console.info(`Selected:`, selection);
  },
});

// Helper function to check if Status component is visible
const checkStatusVisibility = async (shouldBeVisible: boolean) => {
  if (shouldBeVisible) {
    // Status component should be visible - look for "Low" and "High" labels
    await waitFor(() => {
      expect(screen.getByText("Low")).toBeInTheDocument();
      expect(screen.getByText("High")).toBeInTheDocument();
    });
  } else {
    // Status component should not be visible
    await waitFor(() => {
      expect(screen.queryByText("Low")).not.toBeInTheDocument();
      expect(screen.queryByText("High")).not.toBeInTheDocument();
    });
  }
};

// Helper function to check if Status component is visible (without accessibility testing)
const checkStatusVisibilitySimple = async (shouldBeVisible: boolean) => {
  if (shouldBeVisible) {
    // Status component should be visible - look for "Low" and "High" labels
    await waitFor(() => {
      expect(screen.getByText("Low")).toBeInTheDocument();
      expect(screen.getByText("High")).toBeInTheDocument();
    });
  } else {
    // Status component should not be visible
    await waitFor(() => {
      expect(screen.queryByText("Low")).not.toBeInTheDocument();
      expect(screen.queryByText("High")).not.toBeInTheDocument();
    });
  }
};

describe("Status component conditional display", () => {
  // Import the mocked modules
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { Configuration } = require("src/configuration");

  beforeEach(() => {
    // Reset all mocks before each test
    jest.clearAllMocks();

    // Set default values
    Configuration.manipulations.enableStatusPhaseOne = false;
    Configuration.manipulations.enableStatusPhaseTwo = false;
    Configuration.manipulations.enableStatusPhaseThree = false;
  });

  test("Status component not visible when no phase manipulation is enabled", async () => {
    const props = createTrialProps("playerChoice", false);
    render(<Wrapper display={"playerChoice"} props={props} />);

    await checkStatusVisibilitySimple(false);
  });

  test("Status component not visible during practice trials", async () => {
    Configuration.manipulations.enableStatusPhaseOne = true;

    const props = createTrialProps("playerChoice", true); // isPractice: true
    render(<Wrapper display={"playerChoice"} props={props} />);

    await checkStatusVisibility(false);
  });

  test("Status component visible for Phase 1 when the phase manipulation is enabled", async () => {
    Configuration.manipulations.enableStatusPhaseOne = true;

    const props = createTrialProps("playerChoice", false);
    render(<Wrapper display={"playerChoice"} props={props} />);

    await checkStatusVisibility(true);
  });

  test("Status component not visible for Phase 1 when the phase manipulation is disabled", async () => {
    Configuration.manipulations.enableStatusPhaseOne = false;

    const props = createTrialProps("playerChoice", false);
    render(<Wrapper display={"playerChoice"} props={props} />);

    await checkStatusVisibility(false);
  });

  test("Status component visible for Phase 2 when the phase manipulation is enabled", async () => {
    Configuration.manipulations.enableStatusPhaseTwo = true;

    const props = createTrialProps("playerGuess", false);
    render(<Wrapper display={"playerGuess"} props={props} />);

    await checkStatusVisibility(true);
  });

  test("Status component not visible for Phase 2 when the phase manipulation is disabled", async () => {
    Configuration.manipulations.enableStatusPhaseTwo = false;

    const props = createTrialProps("playerGuess", false);
    render(<Wrapper display={"playerGuess"} props={props} />);

    await checkStatusVisibility(false);
  });

  test("Status component visible for Phase 3 when the phase manipulation is enabled", async () => {
    Configuration.manipulations.enableStatusPhaseThree = true;

    const props = createTrialProps("playerChoice2", false);
    render(<Wrapper display={"playerChoice2"} props={props} />);

    await checkStatusVisibility(true);
  });

  test("Status component not visible for Phase 3 when the phase manipulation is disabled", async () => {
    Configuration.manipulations.enableStatusPhaseThree = false;

    const props = createTrialProps("playerChoice2", false);
    render(<Wrapper display={"playerChoice2"} props={props} />);

    await checkStatusVisibility(false);
  });

  test("Status component not visible for Phase 1 when different phase manipulation is enabled", async () => {
    Configuration.manipulations.enableStatusPhaseOne = false;
    Configuration.manipulations.enableStatusPhaseTwo = true;

    const props = createTrialProps("playerChoice", false); // Phase 1 trial
    render(<Wrapper display={"playerChoice"} props={props} />);

    await checkStatusVisibility(false);
  });

  test("Status component visible for multiple phases when all manipulations are enabled", async () => {
    Configuration.manipulations.enableStatusPhaseOne = true;
    Configuration.manipulations.enableStatusPhaseTwo = true;
    Configuration.manipulations.enableStatusPhaseThree = true;

    // Test Phase 1
    const props1 = createTrialProps("playerChoice", false);
    const { unmount: unmount1 } = render(<Wrapper display={"playerChoice"} props={props1} />);
    await checkStatusVisibility(true);
    unmount1();

    // Test Phase 2
    const props2 = createTrialProps("playerGuess", false);
    const { unmount: unmount2 } = render(<Wrapper display={"playerGuess"} props={props2} />);
    await checkStatusVisibility(true);
    unmount2();

    // Test Phase 3
    const props3 = createTrialProps("playerChoice2", false);
    render(<Wrapper display={"playerChoice2"} props={props3} />);
    await checkStatusVisibility(true);
  });
});

describe("Button input", () => {
  beforeEach(() => {
    Configuration.manipulations.useButtonInput = true;
  });

  afterEach(() => {
    Configuration.manipulations.useButtonInput = false;
    Configuration.features.enableTutorialOverlay = false;
  });

  test("selects the highlighted option and ignores keys during the transition", async () => {
    const handler = jest.fn();
    render(<Wrapper display={"playerChoice"} props={{ ...createTrialProps("playerChoice"), handler }} />);
    await waitFor(() => expect(screen.getAllByText("You")).not.toBe(null));

    // Highlight option 2 and select it, then press `SELECT` again during the transition
    fireEvent.keyDown(document, { key: BINDINGS.NEXT });
    fireEvent.keyDown(document, { key: BINDINGS.SELECT });
    fireEvent.keyDown(document, { key: BINDINGS.SELECT });

    // The trial ends 2250 ms after the selection, and only once
    await waitFor(() => expect(handler).toHaveBeenCalled(), { timeout: 3000 });
    await new Promise(resolve => setTimeout(resolve, 500));
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler.mock.calls[0][0]).toBe("Option 2");
  });

  test("continues from the practice outcome dialog with `SELECT`", async () => {
    Configuration.features.enableTutorialOverlay = true;
    const handler = jest.fn();
    render(
      <Wrapper
        display={"playerChoicePractice"}
        props={{ ...createTrialProps("playerChoicePractice", true), handler }}
      />
    );
    await waitFor(() => expect(screen.getAllByText("You")).not.toBe(null));

    // Select option 1, which shows the outcome dialog
    fireEvent.keyDown(document, { key: BINDINGS.SELECT });
    await screen.findByText("Practice");
    expect(handler).not.toHaveBeenCalled();

    // `SELECT` again starts the transition
    fireEvent.keyDown(document, { key: BINDINGS.SELECT });
    await waitFor(() => expect(handler).toHaveBeenCalled(), { timeout: 3000 });
    expect(handler.mock.calls[0][0]).toBe("Option 1");
  });
});
