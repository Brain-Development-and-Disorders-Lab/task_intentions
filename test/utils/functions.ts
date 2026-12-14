/**
 * @file Test helpers: trial parameters, a `Handler` with default data, and a `render` function
 * that wraps components in the task theme.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */

import { ReactElement } from "react";

import { render, RenderOptions, RenderResult } from "@testing-library/react";
import TestWrapper from "./TestWrapper";

import Handler from "src/classes/Handler";

import { Display, IntentionsNode } from "types";

/**
 * Create trial parameters with default values
 * @param {Display} display the screen being tested
 * @return {IntentionsNode} the trial parameters
 */
export const getTrialConfiguration = (display: Display): IntentionsNode => {
  return {
    trial_number: 1,
    display: display,
    optionOneParticipant: 0,
    optionOnePartner: 0,
    optionTwoParticipant: 0,
    optionTwoPartner: 0,
    typeOne: "",
    typeTwo: "",
    answer: "Option 1",
    isPractice: false,
    runComputeOperation: false,
    mode: "facilitator",
    state: "matchingIntentions",
  };
};

/**
 * Create a `Handler` with default trial data and a callback that does nothing
 * @param {Display} display the screen being tested
 * @return {Handler} the handler
 */
export const getHandler = (display: Display): Handler => {
  return new Handler(
    {
      trial_number: 1,
      display: display,
      participantID: "default",
      playerPoints_option1: NaN,
      partnerPoints_option1: NaN,
      playerPoints_option2: NaN,
      partnerPoints_option2: NaN,
      playerPoints_selected: NaN,
      partnerPoints_selected: NaN,
      participantDefaultStatus: 0,
      partnerCyberballLowStatus: 0,
      partnerCyberballHighStatus: 0,
      partnerOneLowStatus: 0,
      partnerOneHighStatus: 0,
      partnerTwoLowStatus: 0,
      partnerTwoHighStatus: 0,
      partnerThreeLowStatus: 0,
      partnerThreeHighStatus: 0,
      selectedOption_player: NaN,
      realAnswer: "Option 1",
      questionnaireResponseInferenceSelfish: NaN,
      questionnaireResponseInferenceHarm: NaN,
      questionnaireResponseAgency: NaN,
      questionnaireResponseClassification: "",
      questionnaireResponseCloseFriends: NaN,
      questionnaireResponsePartyInvitations: NaN,
      questionnaireResponseMeanPeople: NaN,
      questionnaireResponseSocialMediaFollowers: NaN,
      questionnaireResponseSocialMediaFollowing: NaN,
      questionnaireResponsesDASS: [],
      questionnaireResponsesScreentime: [],
      questionnaireResponsesDemographicsAge: NaN,
      questionnaireResponsesDemographicsGender: "",
      questionnaireResponsesDemographicsEthnicity: "",
      questionnaireResponsesDemographicsHouseholdIncome: "",
      questionnaireResponsesDemographicsEducation: "",
      questionnaireResponsesDemographicsSocialMediaDaily: false,
      questionnaireResponsesDemographicsSocialMediaPlatforms: "",
      trialDuration: 100,
      correctGuess: NaN,
      server_alpha_par: NaN,
      server_beta_par: NaN,
      server_alpha_ppt: NaN,
      server_beta_ppt: NaN,
      matching_model: "",
      agreement_lower: NaN,
      agreement_upper: NaN,
      setupDuration: 0,
      operationDuration: 0,
      signalTimestamps: [],
      cyberballTossCount: NaN,
      cyberballParticipantTossCount: NaN,
      cyberballParticipantCatchCount: NaN,
    },
    () => {
      return;
    }
  );
};

/**
 * Render a React element inside `TestWrapper`
 * @param {ReactElement} ui the element to render
 * @param {Omit<RenderOptions, "wrapper">} options other render options
 * @return {RenderResult} the render result
 */
const customRender = (ui: ReactElement, options?: Omit<RenderOptions, "wrapper">): RenderResult =>
  render(ui, { wrapper: TestWrapper, ...options });

export * from "@testing-library/react";
export { customRender as render };
