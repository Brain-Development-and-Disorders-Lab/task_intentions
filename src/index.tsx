/**
 * @file Entry point. Applies the Electron settings, sets up the experiment state and WebR, builds
 * the jsPsych timeline, and starts the experiment.
 *
 * Timeline: optional participant ID and fullscreen, WebR setup, optional controls instructions,
 * overview, avatar selection, optional social status questionnaire, optional status display
 * introduction, optional Cyberball, the three stages of the Intentions Game, optional ending
 * questionnaires, and the end screen.
 *
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import React from "react";
import { Box, Grommet, Heading, Paragraph } from "grommet";

import type { Display, Options, Row, Stage, Timeline, TimelineNode } from "types";

// jsPsych is a global, loaded by `neurocog`
declare const jsPsych: any;

import { Configuration } from "src/configuration";
import { Theme } from "src/theme";

// Trial spreadsheet, parsed into rows by `csv-loader`
import Default from "data/default.csv";

import {
  endWithError,
  generateStatuses,
  getModelInput,
  initializeLocalStorage,
  react2html,
  saveDataOnError,
} from "src/util";
import { shuffle } from "d3-array";
import { BINDINGS } from "src/bindings";
import consola from "consola";
import { v4 as uuidv4 } from "uuid";
import { Experiment } from "neurocog";
import Compute, { getComputeOptions } from "src/classes/Compute";

// jsPsych plugins used in the timeline
import "jspsych/plugins/jspsych-fullscreen";
import "jspsych/plugins/jspsych-instructions";
import "jspsych/plugins/jspsych-survey-html-form";
import "jspsych-attention-check";

// Registers the custom plugin, which must happen before the timeline uses it
import "src/plugin";

// Apply the settings from `config.json` when running in Electron
if (window.electron) {
  Object.assign(Configuration.manipulations, window.electron.config.manipulations);
  Object.assign(Configuration.features, window.electron.config.features);
  Object.assign(BINDINGS, window.electron.config.bindings);
}

// Applies the Gorilla manipulations when running on Gorilla, and sets `window.Experiment`
const experiment = new Experiment(Configuration);
consola.info("Experiment start:", new Date().toISOString());
consola.info("Features:", Configuration.features);

const { manipulations } = Configuration;

// Record the time of every MRI signal for the whole run. The list is saved with the 'end' trial.
document.addEventListener("keydown", event => {
  if (event.repeat) return;
  if (event.key === BINDINGS.SIGNAL) {
    consola.debug("Received signal:", Date.now());
    const collectedSignals = experiment.getState().get("signalTimestamps") as number[];
    experiment.getState().set("signalTimestamps", [...collectedSignals, Date.now()]);
  }
});

// Identifies this run in local storage and in the names of the files saved by Electron
const experimentID = `${Configuration.studyName}-${uuidv4()}`;
experiment.getState().set("experimentID", experimentID);
initializeLocalStorage(experimentID);
window.electron?.saveConfiguration(experimentID);

// Generate the status values for the participant and each partner
for (const [key, value] of Object.entries(generateStatuses())) {
  experiment.getState().set(key, value);
}

// Save the data (Electron) on any uncaught error, which `neurocog` shows on its error screen
window.addEventListener("error", saveDataOnError);

// `useAlternativeMatching` selects the R model, and `partnerSimilarityLower` and
// `partnerSimilarityUpper` set the agreement window of the alternative model. An invalid window
// makes the setup reject.
// Start the WebR setup. A failure is only logged here, as jsPsych may not have started yet; the first
// loading screen waits for the setup and shows the error screen.
window.Compute = new Compute(getComputeOptions(manipulations));
window.Compute.setup().catch(error => consola.error(error));

// Avatars are generated from their name, so add the time to give each run different partner avatars
for (let i = 0; i < Configuration.avatars.names.partner.length; i++) {
  const partner = Configuration.avatars.names.partner[i];
  Configuration.avatars.names.partner[i] = `${partner} ${performance.now()}`;
}

/**
 * Render a page of instructions as HTML
 * @param {string} heading section heading, shown below "Instructions"
 * @param {React.ReactNode[]} paragraphs content, one paragraph each
 * @return {string} HTML of the page
 */
const page = (heading: string, ...paragraphs: React.ReactNode[]): string =>
  react2html(
    <Grommet>
      <Box style={{ maxWidth: "50%", margin: "auto" }}>
        <Heading level={1} margin="small" fill>
          Instructions
        </Heading>
        <Heading level={2} margin="small" fill>
          {heading}
        </Heading>
        {paragraphs.map((paragraph, index) => (
          <Paragraph key={index} margin="small" size="large" fill>
            {paragraph}
          </Paragraph>
        ))}
      </Box>
    </Grommet>
  );

/**
 * Create an instructions trial. With `useButtonInput`, the pages can also be changed with the
 * `NEXT` and `PREVIOUS` keys.
 * @param {string[]} pages HTML of each page
 * @return {TimelineNode} the instructions trial
 */
const instructions = (pages: string[]): TimelineNode => ({
  type: "instructions",
  pages,
  allow_keys: manipulations.useButtonInput,
  key_forward: BINDINGS.NEXT,
  key_backward: BINDINGS.PREVIOUS,
  show_page_number: true,
  show_clickable_nav: true,
});

/**
 * Create an attention check, followed by the given instructions again if answered incorrectly
 * @param {string} prompt the question
 * @param {string[]} responses the possible answers
 * @param {number} correct index of the correct answer in `responses`
 * @param {{ correct: string, incorrect: string }} feedback feedback shown for each outcome
 * @param {string[]} review HTML of the instructions pages to show after an incorrect answer
 * @return {Timeline} the attention check and the conditional instructions
 */
const attentionCheck = (
  prompt: string,
  responses: string[],
  correct: number,
  feedback: { correct: string; incorrect: string },
  review: string[]
): Timeline => [
  {
    type: "attention-check",
    style: "radio",
    prompt,
    responses,
    correct,
    feedback,
    input_schema: {
      select: manipulations.useButtonInput ? BINDINGS.SELECT : null,
      next: manipulations.useButtonInput ? BINDINGS.NEXT : null,
      previous: manipulations.useButtonInput ? BINDINGS.PREVIOUS : null,
    },
    confirm_continue: false,
  },
  {
    timeline: [instructions(review)],
    conditional_function: () => !jsPsych.data.get().last(1).values()[0].attentionCorrect,
  },
];

/**
 * Create a trial of the custom plugin
 * @param {Display} display the screen to show
 * @param {Record<string, unknown>} parameters other plugin parameters
 * @return {TimelineNode} the trial
 */
const screen = (display: Display, parameters: Record<string, unknown> = {}): TimelineNode =>
  ({ type: Configuration.studyName, display, ...parameters } as TimelineNode);

/**
 * Create a practice trial
 * @param {Display} display the trial type
 * @param {number[]} points points for the participant and partner in option one, then option two
 * @param {Options} answer the partner's choice in 'playerGuessPractice' trials, otherwise ""
 * @return {TimelineNode} the practice trial
 */
const practiceTrial = (display: Display, points: number[], answer: Options): TimelineNode => ({
  type: Configuration.studyName,
  optionOneParticipant: points[0],
  optionOnePartner: points[1],
  optionTwoParticipant: points[2],
  optionTwoPartner: points[3],
  typeOne: "",
  typeTwo: "",
  display,
  answer,
  isPractice: true,
});

// Trials per stage with `partner: "test"`
const TEST_TRIALS_PER_STAGE = 10;

/**
 * Create the trials of one stage from `data/default.csv`, in random order and numbered from 1. With
 * `partner: "test"`, only the first `TEST_TRIALS_PER_STAGE` rows of the stage are used. In
 * 'playerGuess' trials, only the number of rows is used: the 'Trial' screen replaces the points and
 * answer with the partner choices generated by the model.
 * @param {Display} display the trial type
 * @return {Timeline} the trials
 */
const stageTrials = (display: Display): Timeline => {
  const rows = Default.filter((row: Row) => row.display === display);
  const trials = (manipulations.partner === "test" ? rows.slice(0, TEST_TRIALS_PER_STAGE) : rows).map((row: Row) => ({
    type: Configuration.studyName,
    optionOneParticipant: row.Option1_PPT,
    optionOnePartner: row.Option1_Partner,
    optionTwoParticipant: row.Option2_PPT,
    optionTwoPartner: row.Option2_Partner,
    typeOne: row.Type1,
    typeTwo: row.Type2,
    display,
    answer: row.ANSWER,
  }));
  return shuffle(trials).map((trial, index) => ({ ...trial, trial_number: index + 1 }));
};

/**
 * Create the screens that wait for the facilitator, then the MRI signal, before a stage. Used only
 * with `useButtonInput`.
 * @return {Timeline} the waiting screens, or none
 */
const waitingScreens = (): Timeline =>
  manipulations.useButtonInput ? [screen("waiting", { mode: "facilitator" }), screen("waiting", { mode: "mri" })] : [];

/**
 * Create the sequence matching the participant with the partner of a stage
 * @param {number} partner index of the partner's avatar in `Configuration.avatars.names.partner`
 * @param {boolean} runComputeOperation whether to run the model that generates the partner's choices
 * from the participant's stage one choices
 * @return {Timeline} the instructions, loading and loaded screens
 */
const matching = (partner: number, runComputeOperation = false): Timeline => [
  instructions([
    react2html(
      <Grommet>
        <Box>
          <Heading level={1} margin="small" fill>
            Instructions
          </Heading>
          <Heading level={2} margin="small" fill>
            Matching
          </Heading>
          <Paragraph margin="small" size="large" fill>
            You will now be matched with a partner.
          </Paragraph>
          <Paragraph margin="small" size="large" fill>
            Press &#39;Next &gt;&#39; to continue.
          </Paragraph>
        </Box>
      </Grommet>
    ),
  ]),
  screen("loading", {
    state: "matchingIntentions",
    runComputeOperation,
    on_start: () => experiment.getState().set("partnerAvatar", partner),
  }),
  screen("loaded", { state: "matchingIntentions" }),
];

/**
 * Create the screen previewing the partner's status, if the status is shown in the next stage
 * @param {Stage} nextPhase the next stage
 * @param {boolean} isEnabled whether the status is shown in the next stage
 * @return {Timeline} the preview screen, or none
 */
const statusPreview = (nextPhase: Stage, isEnabled: boolean): Timeline =>
  isEnabled ? [screen("statusPreview", { nextPhase })] : [];

const PRESS_NEXT = "Press 'Next >' to continue.";

const timeline: Timeline = [];

if (manipulations.requireID) {
  timeline.push({
    type: "survey-html-form",
    preamble: `<p>Please enter the 8 digit participant LUID.</p>`,
    html: `<input name="participantID" type="text" required/></br></br>`,
  });
}

if (Configuration.features.enableFullscreen) {
  timeline.push({
    type: "fullscreen",
    message: `<p>Click 'Continue' to enter fullscreen mode.</p>`,
    fullscreen_mode: true,
  });
}

// Wait for WebR and the R packages
timeline.push(screen("loading", { state: "default", runComputeSetup: true, runComputeOperation: false }));

if (manipulations.useButtonInput) {
  timeline.push(
    instructions([
      react2html(
        <Grommet>
          <Box style={{ maxWidth: "50%", margin: "auto" }}>
            <Heading level={1} margin={"small"} fill>
              Instructions
            </Heading>
            <Heading level={2} margin="small" fill>
              Controls
            </Heading>
            <Paragraph size={"large"} margin={"small"} fill>
              When interacting with the game interface, the currently selected element will be highlighted with a gray
              outline. An example is shown below:
            </Paragraph>
            <Box
              width={"fit-content"}
              pad={"xsmall"}
              round
              border={{ color: Theme.global.colors.selectedElement, size: "large" }}
              alignSelf={"center"}
            >
              <Paragraph margin={"small"} size={"large"} fill>
                <b>Element</b>
              </Paragraph>
            </Box>
            <Box alignSelf={"center"} margin={"none"}>
              <Paragraph size={"large"} textAlign={"start"}>
                <b>Button {BINDINGS.PREVIOUS}</b> selects the <b>previous</b> element;
                <br />
                <b>Button {BINDINGS.NEXT}</b> selects the <b>next</b> element; and
                <br />
                <b>Button {BINDINGS.SELECT}</b> interacts with the <b>currently selected</b> element.
                <br />
              </Paragraph>
            </Box>
            <Paragraph size={"large"} margin={"small"} fill>
              When viewing instruction screens (e.g. this one), <b>Button {BINDINGS.NEXT}</b> continues to the next page
              and <b>Button {BINDINGS.PREVIOUS}</b> returns to the previous page.
            </Paragraph>
          </Box>
        </Grommet>
      ),
    ])
  );
}

if (manipulations.enableCyberball) {
  timeline.push(
    instructions([
      page(
        "Overview",
        "You will now play two social games with other players, followed by some questionnaires.",
        "Please press 'Next >' to view instructions for the first game."
      ),
    ]),
    instructions([
      page(
        "Ball-Tossing Game",
        <>
          You will now play a short ball-tossing game with two partners. When you have the ball, you can choose to{" "}
          <b>throw it to one of your partners</b>.
        </>,
        <>
          Click on the partner you want to throw the ball to. If you throw it to your partner, they can either{" "}
          <b>throw it back to you</b> or <b>throw it to the other partner</b>.
        </>,
        "Press 'Next >' to continue."
      ),
      page(
        "Ball-Tossing Game",
        "After a duration, this game will end and you will continue with the next stage of the task.",
        "In the game, you will be able to see one of your partner's social standing in relation to your own.",
        "Press 'Next >' to choose an avatar and play the first social game."
      ),
    ])
  );
} else {
  timeline.push(
    instructions([
      page(
        "Overview",
        "You will now play one social game with other players, followed by some questionnaires.",
        "Please press 'Next >' to choose an avatar and start the social game."
      ),
    ])
  );
}

timeline.push(screen("selection"));

if (manipulations.enableSocialStatusQuestionnaire) {
  timeline.push(
    instructions([
      page("Social Life", "We are now going to ask you some questions about your social life.", PRESS_NEXT),
    ]),
    screen("status"),
    instructions([
      page(
        "Social Life",
        "Thank you. Given your answers we are now going to calculate your social standing in comparison to all other players.",
        PRESS_NEXT
      ),
    ]),
    // Show the participant's generated status
    screen("loading", { state: "social", runComputeOperation: false }),
    screen("loaded", { state: "social" })
  );
}

// Introduce the status display with an example practice trial, if the status is shown anywhere
if (
  manipulations.enableStatusPhaseOne ||
  manipulations.enableStatusPhaseTwo ||
  manipulations.enableStatusPhaseThree ||
  manipulations.enableCyberball
) {
  timeline.push({
    ...practiceTrial("playerChoicePractice", [5, 9, 9, 9], "Option 1"),
    spotlight: {
      enabled: true,
      target: "status",
      message:
        "During some stages, you will be able to see your social standing in relation to your partner, based on the information you just provided. This example shows your partner with a lower standing.",
    },
  });
}

if (manipulations.enableCyberball) {
  timeline.push(
    screen("loading", { state: "matchingCyberball" }),
    screen("loaded", { state: "matchingCyberball" }),
    screen("cyberball", {
      isInclusive: manipulations.cyberballIsInclusive,
      probabilities: Configuration.cyberball.probabilities,
    }),
    instructions([
      page(
        "Ball-Tossing Game",
        "That concludes the ball-tossing game! You will now continue with the next social game.",
        PRESS_NEXT
      ),
    ])
  );
}

const intentionsInstructions = [
  page(
    "Overview",
    "During this task you and a partner will be choosing how to divide a sum of points between each other. Your ID will not be revealed to your partner, and you won't be able to see the ID of your partner.",
    <>
      This game consists of three stages. You are matched with a <b>different</b> partner before each stage.
    </>,
    "You will be paid a bonus at the end of the game which depends upon the number of points you each managed to accumulate while playing. If you earn over 1000 points in total across all three stages, you will automatically be placed into a lottery for your chance to win an extra £10."
  ),
  page(
    "Overview",
    <>
      In stage one of this game, <b>you</b> will be choosing how the points are split between you and your partner.
    </>,
    <>
      In stage two, you will play with a <b>new partner</b> for 54 rounds. In this stage your <b>partner</b> will choose
      how to split the points. You need to guess how your partner plans to divide the points each round. You will earn
      bonus points for each correct prediction.
    </>,
    <>
      In stage three, you will play with <b>yet another new partner</b> where <b>you</b> will again be choosing how to
      split the points.
    </>
  ),
  page(
    "Overview",
    "At the end of all the stages you will be shown a summary of how many points you and your partner accumulated during that phase.",
    ...(manipulations.enableEndingQuestionnaires
      ? ["There will be some extra questionnaires after completing all the stages."]
      : []),
    "Press 'Next >' to continue to the instructions for the first stage."
  ),
];

const phaseOneInstructions = [
  page(
    "Stage One",
    <>
      In this stage, <b>you</b> are tasked with distributing points between yourself and your partner. You may choose to
      distribute the points however you like. This stage will consist of 36 rounds.
    </>,
    "Remember, the number of points each player holds at the end of the game will determine if they are entered into the bonus lottery."
  ),
];

const phaseTwoInstructions = [
  page(
    "Stage Two",
    <>
      In this stage, <b>you will play with a new partner</b>. This time your partner will be the one choosing how the
      points are split between you both.
    </>,
    "Remember, your partner will be different to the one you played with earlier. Your partner will not know how many points you have accumulated over the course of the game so far.",
    <b>
      Your task will be to try to guess how your partner plans to divide the points between the two of you each round.
    </b>
  ),
  page(
    "Stage Two",
    <>
      <b>
        The number of times you correctly guess your partner&#39;s choices will be multiplied by 10 and added to your
        total points
      </b>
      . This will contribute to your chance to win a bonus at the end of the game.
    </>,
    "Let's get used to how stage two looks with some practice trials.",
    "In these practice trials, the points will not count toward your total and the decisions made by your partner are not real.",
    "Click 'Next >' to begin!"
  ),
];

const phaseThreeInstructions = [
  page(
    "Stage Three",
    <>
      In the final stage of this game, <b>you</b> will again be choosing how the points are split between yourself and
      your partner. As before, you may choose to distribute the points however you like.
    </>,
    "Remember, your partner will be different to the ones you have previously played. You will not know how many points they have accumulated over the course of the game so far.",
    "Click 'Next >' to be matched with your partner and start stage three. There will be no practice trials beforehand. You will answer a few questions before commencing the stage to ensure you understand the instructions."
  ),
];

// Stage one: the participant chooses how to split the points
timeline.push(
  instructions([
    ...intentionsInstructions,
    ...phaseOneInstructions,
    page(
      "Stage One",
      "Let's get used to how the game looks with some practice trials.",
      <>
        In these practice trials, the points will not count toward your total and your partner is not real. You will
        play <b>3</b> practice trials.
      </>,
      PRESS_NEXT
    ),
  ]),
  practiceTrial("playerChoicePractice", [10, 8, 8, 8], ""),
  practiceTrial("playerChoicePractice", [7, 2, 8, 6], ""),
  practiceTrial("playerChoicePractice", [7, 7, 10, 7], ""),
  instructions([
    page(
      "Stage One",
      "The practice trials are now over. Let's start the first stage of the game. You will answer a few questions before commencing the stage to ensure you understand the instructions.",
      "Press 'Next >' to begin!"
    ),
  ]),
  ...attentionCheck(
    "In this stage of the game, who will be choosing the number of points that you and your partner get?",
    ["My partner", "Me", "By lottery"],
    1,
    {
      correct: "Correct! You will be choosing the points you and your partner get.",
      incorrect: "Incorrect. You will be choosing the points. Please review the following instructions.",
    },
    [...intentionsInstructions, ...phaseOneInstructions]
  ),
  ...attentionCheck(
    "How many points do you need to earn across all three phases of the game to be entered into the bonus lottery?",
    ["1000", "500", "By lottery"],
    0,
    {
      correct:
        "Correct! You need to earn 1000 points across all three phases of the game to be entered into the bonus lottery.",
      incorrect:
        "Incorrect. You need to earn 1000 points across all three phases of the game to be entered into the bonus lottery. Please review the following instructions.",
    },
    [...intentionsInstructions, ...phaseOneInstructions]
  ),
  ...matching(0),
  ...statusPreview("phaseOne", manipulations.enableStatusPhaseOne),
  ...waitingScreens(),
  ...stageTrials("playerChoice")
);

// Stage two: the participant guesses how the partner splits the points
timeline.push(
  {
    ...instructions(phaseTwoInstructions),
    // Start the partner model on the stage one choices. The stage two matching screen waits for the result.
    on_start: () => {
      window.Compute.runModel(getModelInput()).catch(endWithError);
    },
  },
  practiceTrial("playerGuessPractice", [5, 9, 9, 9], "Option 1"),
  practiceTrial("playerGuessPractice", [6, 6, 10, 6], "Option 1"),
  practiceTrial("playerGuessPractice", [8, 8, 10, 8], "Option 1"),
  instructions([
    page(
      "Stage Two",
      "The practice trials are now over. Let's start the second stage of the game. You will answer a few questions before commencing the stage to ensure you understand the instructions.",
      "Press 'Next >' to begin!"
    ),
  ]),
  ...attentionCheck(
    "In Stage Two, who will be choosing the points you and your partner get?",
    ["Me", "By lottery", "My partner"],
    2,
    {
      correct: "Correct! Your partner will be choosing the points you and your partner get.",
      incorrect: "Incorrect. Your partner will be choosing the points. Please review the following instructions.",
    },
    phaseTwoInstructions
  ),
  ...attentionCheck(
    "What multiplier will be added to your total correct predictions about your partner?",
    [
      "My total correct answers will be multiplied by 5 and added to my points.",
      "My total correct answers will be multiplied by 10 and added to my points.",
    ],
    1,
    {
      correct: "Correct! Your total correct answers will be multiplied by 10 and added to your points.",
      incorrect:
        "Incorrect. Your total correct answers will be multiplied by 10 and added to your points. Please review the following instructions.",
    },
    phaseTwoInstructions
  ),
  // Generate the partner's behavior from the participant's stage one choices
  ...matching(1, true),
  ...statusPreview("phaseTwo", manipulations.enableStatusPhaseTwo),
  ...waitingScreens(),
  ...stageTrials("playerGuess"),
  screen("inference"),
  screen("classification")
);

// Stage three: the participant chooses how to split the points with a new partner
timeline.push(
  instructions(phaseThreeInstructions),
  ...attentionCheck(
    "Who is going to be your interaction partner in Stage Three?",
    ["A new anonymous partner.", "My partner from Stage Two."],
    0,
    {
      correct: "Correct! You will be interacting with a new anonymous partner in Stage Three.",
      incorrect:
        "Incorrect. You will be interacting with a new anonymous partner in Stage Three. Please review the following instructions.",
    },
    phaseThreeInstructions
  ),
  ...matching(2),
  ...statusPreview("phaseThree", manipulations.enableStatusPhaseThree),
  ...waitingScreens(),
  ...stageTrials("playerChoice2"),
  screen("summary"),
  screen("agency")
);

if (manipulations.enableEndingQuestionnaires) {
  timeline.push(screen("screentime"), screen("dass"), screen("demographics"), screen("resources"));
}

timeline.push(screen("end"));

experiment.start({
  timeline: timeline,
  show_progress_bar: true,
  show_preload_progress_bar: true,
});
