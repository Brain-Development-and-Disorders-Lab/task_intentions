/**
 * @file Types shared across the task: globals on `window`, timeline nodes, screen and component
 * props, spreadsheet rows, and the format of the trial data.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import { BorderType } from "grommet/utils";
import type { Experiment } from "neurocog";
import type Compute from "src/classes/Compute";
import type { Configuration } from "src/configuration";
import type { BINDINGS } from "src/bindings";

declare global {
  interface Window {
    // Set by `neurocog` when the `Experiment` is created
    Experiment: Experiment;
    // Set in `src/index.tsx`
    Compute: Compute;
    // Defined only when running in Electron, see `electron/preload.js`
    electron?: {
      config: {
        manipulations: typeof Configuration.manipulations;
        features: Partial<typeof Configuration.features>;
        bindings: typeof BINDINGS;
      };
      saveConfiguration: (experimentID: string) => void;
    };
  }
}

export type GenericNode = {
  type?: string;
  trial_number?: number;
  // Called by jsPsych when the trial starts
  on_start?: () => void;
};

// Parameters of the jsPsych fullscreen plugin
export type FullscreenNode = {
  message?: string;
  fullscreen_mode?: boolean;
};

// Parameters of the jsPsych instructions plugin
export type InstructionsNode = {
  pages?: string[];
  allow_keys?: boolean;
  key_forward?: string;
  key_backward?: string;
  show_page_number?: boolean;
  show_clickable_nav?: boolean;
};

// Parameters of the `jspsych-attention-check` plugin
export type ComprehensionNode = {
  prompt?: string;
  style?: "default" | "radio";
  responses?: string[];
  correct?: number;
  feedback?: { correct: string; incorrect: string };
  input_timeout?: number;
  input_schema?: {
    select: string | null;
    next: string | null;
    previous: string | null;
  };
  confirm_continue?: boolean;
};

// Nested timeline, run only if `conditional_function` returns true
export type LoopNode = {
  timeline?: any[];
  conditional_function?: () => boolean;
};

// Parameters of the jsPsych survey-html-form plugin
export type InputNode = {
  preamble?: string;
  html?: string;
};

// Parameters of the custom plugin (`src/plugin.ts`). Each screen uses only some of them.
export type IntentionsNode = {
  // Position of the trial in its stage, from 1
  trial_number: number;
  display: Display;

  // 'Trial' screen: points for the participant and partner in each option
  optionOneParticipant: number;
  optionOnePartner: number;
  optionTwoParticipant: number;
  optionTwoPartner: number;

  // 'Trial' screen: partner type of each option, from the `Type1` and `Type2` spreadsheet columns
  typeOne: string;
  typeTwo: string;

  // 'Trial' screen: the partner's choice in 'playerGuess' trials
  answer: Options;
  isPractice: boolean;

  // 'Loading' and 'Loaded' screens. "matchingIntentions": matching with a partner,
  // "matchingCyberball": matching with the Cyberball partners, "social": generating the
  // participant's status, "default": starting WebR.
  state?: "matchingIntentions" | "matchingCyberball" | "social" | "default";
  // Start WebR and install the R packages
  runComputeSetup?: boolean;
  // Run the model to generate the stage two partner's choices
  runComputeOperation?: boolean;

  // 'StatusPreview' screen: the stage whose partner is shown
  nextPhase?: Stage;

  // 'Waiting' screen: wait for the facilitator key or the MRI signal
  mode: "facilitator" | "mri";

  // 'Trial' screen: highlight a part of the screen with a message
  spotlight?: {
    enabled: boolean;
    target: "status" | "options" | "none";
    message: string;
  };

  // 'Cyberball' screen
  isInclusive?: boolean;
  probabilities?: {
    inclusion: number;
    exclusion: {
      partnerA: number;
      partnerB: number;
    };
  };
};

export type Timeline = TimelineNode[];

export type TimelineNode = GenericNode &
  (FullscreenNode | InstructionsNode | ComprehensionNode | LoopNode | InputNode | IntentionsNode);

// Returned by `ScreenPropFactory.generate`. If `duration` is greater than 0, `callback` is called
// after `duration` ms.
export type ScreenProps = {
  props: Screens;
  callback: (...args) => void;
  duration: number;
};

// The three stages of the Intentions Game
export type Stage = "phaseOne" | "phaseTwo" | "phaseThree";

export type Display =
  | "playerChoice"
  | "playerChoicePractice"
  | "playerChoice2"
  | "playerGuess"
  | "playerGuessPractice"
  | "loading"
  | "loaded"
  | "statusPreview"
  | "selection"
  | "inference"
  | "agency"
  | "classification"
  | "status"
  | "dass"
  | "screentime"
  | "demographics"
  | "summary"
  | "end"
  | "waiting"
  | "cyberball"
  | "resources";

// Values of the `Type1` and `Type2` spreadsheet columns
export type OptionType = "Prosocial" | "Individual" | "Competitive";

// Avatar variants of `boring-neutral-avatars`
export type AvatarStyles = "beam" | "marble" | "pixel" | "sunset" | "ring" | "bauhaus";

export type Options = "Option 1" | "Option 2" | "";

// State of the 'Trial' screen
export type TrialState = {
  hasSelected: boolean;
  highlightedOptionIndex: number;
  selectedOption: Options;
  answer: Options;
};

export type Points = {
  one: {
    participant: number;
    partner: number;
  };
  two: {
    participant: number;
    partner: number;
  };
};

// One stage one choice, as passed to the model. `ppt*` are the participant's points and `par*` the
// partner's in each option, and `Ac` is the selected option (1 or 2).
export type ModelInput = {
  ID: string;
  Trial: number;
  ppt1: number;
  par1: number;
  ppt2: number;
  par2: number;
  Ac: number;
  Phase: number;
};

// Output of the model. Parameters are [alpha, beta]. `partnerChoices` has one entry per stage two
// trial: the points of each option from the partner's perspective (`ppt*` for the partner, `par*`
// for the participant) and the partner's choice, `Ac` (1 or 2).
export type ModelResponse = {
  participantParameters: number[];
  partnerParameters: number[];
  partnerChoices: {
    ppt1: number;
    par1: number;
    ppt2: number;
    par2: number;
    Ac: number;
  }[];
};

// Result of `Compute.runModel`: the model output and the time the model took to run, in ms
export type ModelResult = ModelResponse & {
  duration: number;
};

// Version of the R model: `FUNCTIONS` ("original") or `FUNCTIONS_ALTERNATIVE` ("alternative")
export type MatchingModel = "original" | "alternative";

/**
 * How often, in percent of stage two trials, the partner should make the same choice as the
 * participant. Used only by the alternative model. 50% is what a partner choosing at random would
 * give. Give either:
 * - a range: `{ lower: 20, upper: 40 }` selects partners with agreement between 20% and 40%, or
 * - a median: `{ median: 40 }` selects partners within `width` of it, `width` being 10 unless
 *   given, so `{ median: 40 }` is 30-50% and `{ median: 40, width: 5 }` is 35-45%. The median is
 *   in steps of 10.
 * The window must lie within `AGREEMENT_LIMITS` in `src/classes/Compute.ts` (20-80%), so with the
 * default width the median is 30-70. The bounds are exclusive. If no partner is in the window, a
 * partner closest to its middle is used.
 */
export type AgreementWindow = { lower: number; upper: number } | { median: number; width?: number };

// Options of the `Compute` constructor
export type ComputeOptions = {
  // Version of the R model, "original" unless given
  model?: MatchingModel;
  // Agreement window of the alternative model, `DEFAULT_AGREEMENT_WINDOW` unless given
  agreementWindow?: AgreementWindow;
};

// Manipulations read by `getComputeOptions`, which can be text on Gorilla
export type MatchingManipulations = {
  useAlternativeMatching: unknown;
  partnerSimilarityLower: unknown;
  partnerSimilarityUpper: unknown;
};

export type CyberballGameState = {
  ballOwner: "participant" | "partnerA" | "partnerB";
  canToss: boolean;
  tossCount: number;
  participantTossCount: number;
  participantCatchCount: number;
};

// `Partial` applied at every level of nesting
export type RecursivePartial<T> = {
  [P in keyof T]?: RecursivePartial<T[P]>;
};

// Props of the components in `src/view/components`
export namespace Components {
  type Wrapper = {
    display: Display;
    props:
      | Screens.Loaded
      | Screens.Loading
      | Screens.Trial
      | Screens.SelectAvatar
      | Screens.Inference
      | Screens.Agency
      | Screens.Classification
      | Screens.Status
      | Screens.DASS
      | Screens.Screentime
      | Screens.Demographics
      | Screens.Summary
      | Screens.Waiting
      | Screens.Cyberball
      | Screens.Resources;
  };

  type Option = {
    pointsParticipant: number;
    pointsPartner: number;
  };

  type Card = {
    gridArea?: string;
    name: string;
    points: string;
    avatar: string;
  };

  type Slider = {
    min: number;
    max: number;
    value: number;
    setValue: (value: number) => void;
    leftLabel: string;
    rightLabel: string;
    onChange?: () => any;
    isFocused: boolean;
  };

  type Character = {
    size: number;
    name: string;
    state: string;
    setState: (avatar: string) => void;
    border?: BorderType;
  };

  type Status = {
    // Positions on the 0-100 scale
    participantStatus: number;
    partnerStatus: number;
    // Use the example partner avatar
    isPractice?: boolean;
    hidePartner?: boolean;
  };
}

// Props of the screens in `src/view/screens`
export namespace Screens {
  type GenericScreenProps = {
    trial_number: number;
    display: Display;
  };

  type Loaded = GenericScreenProps & {
    state: "matchingIntentions" | "matchingCyberball" | "social";
    handler: () => void;
  };

  type Loading = GenericScreenProps & {
    state: "matchingIntentions" | "matchingCyberball" | "social" | "default";
    runComputeSetup?: boolean;
    runComputeOperation?: boolean;
    handler?: (
      storeParameters: boolean,
      participantParameters: number[],
      partnerParameters: number[],
      setupDuration: number,
      operationDuration: number
    ) => void;
  };

  type Trial = GenericScreenProps & {
    isPractice: boolean;
    options: Points;
    answer: Options;
    spotlight?: {
      enabled: boolean;
      target: "status" | "options" | "none";
      message: string;
    };
    handler: (selection: Options, points: { options: Points }, answer: Options) => void;
  };

  type SelectAvatar = GenericScreenProps & {
    handler: (selectedIndex: number) => void;
  };

  type Inference = GenericScreenProps & {
    handler: (firstValue: number, secondValue: number) => void;
  };

  type Agency = GenericScreenProps & {
    handler: (firstValue: number) => void;
  };

  type Classification = GenericScreenProps & {
    handler: (classification: string) => void;
  };

  type Status = GenericScreenProps & {
    handler: (
      closeFriends: number,
      partyInvitations: number,
      meanPeople: number,
      socialMediaFollowers: number,
      socialMediaFollowing: number
    ) => void;
  };

  type StatusPreview = GenericScreenProps & {
    nextPhase: Stage;
    handler: () => void;
  };

  type DASS = GenericScreenProps & {
    version: "adult" | "adolescent";
    handler: (responses: number[]) => void;
  };

  type Screentime = GenericScreenProps & {
    handler: (weekdayTime: number, weekendTime: number) => void;
  };

  type Demographics = GenericScreenProps & {
    version: "adult" | "adolescent";
    handler: (
      age: number,
      genderIdentity: string,
      ethnicity: string,
      householdIncome: string,
      education: string,
      socialMediaDaily: boolean,
      socialMediaPlatforms: string
    ) => void;
  };

  type Summary = GenericScreenProps & {
    handler: () => void;
  };

  type Waiting = GenericScreenProps & {
    mode: "facilitator" | "mri";
    handler: () => void;
  };

  type Resources = GenericScreenProps & {
    handler: () => void;
  };

  type Cyberball = GenericScreenProps & {
    // Use `probabilities.inclusion` rather than `probabilities.exclusion`
    isInclusive: boolean;
    // Probability of a partner throwing the ball to the participant
    probabilities: {
      inclusion: number;
      exclusion: {
        partnerA: number;
        partnerB: number;
      };
    };
    handler: (tossCount: number, participantTossCount: number, participantCatchCount: number) => void;
  };
}

// One run in the local storage backup
export type BackupStorage = {
  experimentID: string;
  timestamp: number;
  completed: boolean;
  data: any[];
};

// Row of `data/default.csv`. Other columns are not read.
export type Row = {
  // Stage of the trial. Rows of any other value are ignored.
  display: string;
  ANSWER: Options;
  Option1_PPT: number;
  Option1_Partner: number;
  Option2_PPT: number;
  Option2_Partner: number;
  Type1: OptionType;
  Type2: OptionType;
};

// Data recorded by every trial of the custom plugin, one row of the output
export type Dataframe = {
  trial_number: number;
  display: Display;
  participantID: string;

  playerPoints_option1: number;
  partnerPoints_option1: number;
  playerPoints_option2: number;
  partnerPoints_option2: number;
  playerPoints_selected: number;
  partnerPoints_selected: number;

  selectedOption_player: NaN | 1 | 2;
  realAnswer: Options;
  // In ms
  trialDuration: number;
  correctGuess: NaN | 0 | 1;

  // Model parameters, and the durations of the WebR setup and model run in ms
  server_alpha_ppt: number;
  server_beta_ppt: number;
  server_alpha_par: number;
  server_beta_par: number;
  // R model version and agreement window in percent (NaN for the original model)
  matching_model: "" | MatchingModel;
  agreement_lower: number;
  agreement_upper: number;
  setupDuration: number;
  operationDuration: number;

  // Status values, recorded only by the 'loading' screens
  participantDefaultStatus?: number;
  partnerCyberballLowStatus?: number;
  partnerCyberballHighStatus?: number;
  partnerOneLowStatus?: number;
  partnerOneHighStatus?: number;
  partnerTwoLowStatus?: number;
  partnerTwoHighStatus?: number;
  partnerThreeLowStatus?: number;
  partnerThreeHighStatus?: number;

  // MRI signal times (ms since the Unix epoch), recorded only by the 'end' screen
  signalTimestamps: number[];

  cyberballTossCount: number;
  cyberballParticipantTossCount: number;
  cyberballParticipantCatchCount: number;

  questionnaireResponseInferenceSelfish: number;
  questionnaireResponseInferenceHarm: number;
  questionnaireResponseAgency: number;
  questionnaireResponseClassification: string;
  questionnaireResponseCloseFriends: number;
  questionnaireResponsePartyInvitations: number;
  questionnaireResponseMeanPeople: number;
  questionnaireResponseSocialMediaFollowers: number;
  questionnaireResponseSocialMediaFollowing: number;
  questionnaireResponsesDASS: number[];
  questionnaireResponsesScreentime: number[];
  questionnaireResponsesDemographicsAge: number;
  questionnaireResponsesDemographicsGender: string;
  questionnaireResponsesDemographicsEthnicity: string;
  questionnaireResponsesDemographicsHouseholdIncome: string;
  questionnaireResponsesDemographicsEducation: string;
  questionnaireResponsesDemographicsSocialMediaDaily: boolean;
  questionnaireResponsesDemographicsSocialMediaPlatforms: string;
};
