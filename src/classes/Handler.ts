/**
 * @file `Handler` class. Each trial creates one, and its methods are passed to the screen as the
 * screen's `handler`. Each method records the screen's responses in the trial's data, then calls
 * the callback that finishes the trial.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import type { Dataframe, Options, Points } from "types";
import consola from "consola";

/**
 * Response handlers for the screens of one trial
 */
class Handler {
  private dataframe: Dataframe;
  public callback: () => void;

  /**
   * Create the handlers for one trial
   * @param {Dataframe} dataframe data of the trial, updated by the handlers
   * @param {function(): void} callback finishes the trial, called by every handler
   */
  constructor(dataframe: Dataframe, callback: () => void) {
    this.dataframe = dataframe;
    this.callback = callback;
  }

  /**
   * Get the data of the trial
   * @return {Dataframe} the data of the trial
   */
  public getDataframe(): Dataframe {
    return this.dataframe;
  }

  /**
   * Record the option selected in a 'Trial' screen
   * @param {Options} option the option selected by the participant
   * @param {{ options: Points }} points points of both options
   * @param {Options} answer the partner's choice ('playerGuess' trials), or the given answer
   */
  public option(option: Options, points: { options: Points }, answer: Options): void {
    consola.debug("Option response:", option, points, answer);
    this.dataframe.realAnswer = answer;

    // Recorded for all trials, but only meaningful in 'playerGuess' trials
    this.dataframe.correctGuess = option === answer ? 1 : 0;

    this.dataframe.selectedOption_player = option === "Option 1" ? 1 : 2;

    this.dataframe.playerPoints_option1 = points.options.one.participant;
    this.dataframe.partnerPoints_option1 = points.options.one.partner;
    this.dataframe.playerPoints_option2 = points.options.two.participant;
    this.dataframe.partnerPoints_option2 = points.options.two.partner;

    if (option === "Option 1") {
      this.dataframe.playerPoints_selected = points.options.one.participant;
      this.dataframe.partnerPoints_selected = points.options.one.partner;
    } else {
      this.dataframe.playerPoints_selected = points.options.two.participant;
      this.dataframe.partnerPoints_selected = points.options.two.partner;
    }

    this.callback();
  }

  /**
   * Store the avatar chosen in the 'SelectAvatar' screen in the experiment state
   * @param {number} selection index of the avatar in `Configuration.avatars.names.participant`
   */
  public selection(selection: number): void {
    consola.debug("Selection response:", selection);
    window.Experiment.getState().set("participantAvatar", selection);

    this.callback();
  }

  /**
   * Record the responses to the 'Inference' screen
   * @param {number} one first slider (partner motivated by earning points), 0-100
   * @param {number} two second slider (partner motivated by reducing the participant's bonus), 0-100
   */
  public inference(one: number, two: number): void {
    consola.debug("Inference responses:", one, two);
    this.dataframe.questionnaireResponseInferenceSelfish = one;
    this.dataframe.questionnaireResponseInferenceHarm = two;

    this.callback();
  }

  /**
   * Record the response to the 'Agency' screen
   * @param {number} value slider value, 0-100
   */
  public agency(value: number): void {
    consola.debug("Agency response:", value);
    this.dataframe.questionnaireResponseAgency = value;

    this.callback();
  }

  /**
   * Record the response to the 'Classification' screen
   * @param {string} type text of the option selected by the participant
   */
  public classification(type: string): void {
    consola.debug("Classification response:", type);
    this.dataframe.questionnaireResponseClassification = type;

    this.callback();
  }

  /**
   * Record the responses to the social status questionnaire ('Status' screen)
   * @param {number} closeFriends number of close friends
   * @param {number} partyInvitations how often invited to parties, 0 (never) to 7 (all the time)
   * @param {number} meanPeople how often people are mean, 0 (never) to 7 (all the time)
   * @param {number} socialMediaFollowers number of social media followers
   * @param {number} socialMediaFollowing number of social media accounts followed
   */
  public status(
    closeFriends: number,
    partyInvitations: number,
    meanPeople: number,
    socialMediaFollowers: number,
    socialMediaFollowing: number
  ): void {
    consola.debug(
      "Status responses:",
      closeFriends,
      partyInvitations,
      meanPeople,
      socialMediaFollowers,
      socialMediaFollowing
    );
    this.dataframe.questionnaireResponseCloseFriends = closeFriends;
    this.dataframe.questionnaireResponsePartyInvitations = partyInvitations;
    this.dataframe.questionnaireResponseMeanPeople = meanPeople;
    this.dataframe.questionnaireResponseSocialMediaFollowers = socialMediaFollowers;
    this.dataframe.questionnaireResponseSocialMediaFollowing = socialMediaFollowing;

    this.callback();
  }

  /**
   * Record the results of a 'Loading' screen, and the status values of the participant and every
   * partner
   * @param {boolean} storeParameters whether the model ran, so the parameters, the R model and its
   * agreement window (`window.Compute.matching`) should be recorded
   * @param {number[]} participantParameters participant's model parameters, [alpha, beta]
   * @param {number[]} partnerParameters partner's model parameters, [alpha, beta]
   * @param {number} setupDuration duration of the WebR setup in ms, or 0
   * @param {number} operationDuration duration of the model run in ms, or 0
   */
  public loading(
    storeParameters: boolean,
    participantParameters: number[],
    partnerParameters: number[],
    setupDuration: number,
    operationDuration: number
  ): void {
    if (storeParameters) {
      consola.debug("Loading responses:", participantParameters, partnerParameters);
      this.dataframe.server_alpha_ppt = participantParameters[0];
      this.dataframe.server_beta_ppt = participantParameters[1];

      this.dataframe.server_alpha_par = partnerParameters[0];
      this.dataframe.server_beta_par = partnerParameters[1];

      // Which R model generated the partner, and its agreement window in percent
      const { model, agreementLower, agreementUpper } = window.Compute.matching;
      this.dataframe.matching_model = model;
      this.dataframe.agreement_lower = agreementLower;
      this.dataframe.agreement_upper = agreementUpper;
    }

    this.dataframe.setupDuration = 0;
    this.dataframe.operationDuration = 0;
    if (setupDuration > 0) {
      this.dataframe.setupDuration = setupDuration;
    }
    if (operationDuration > 0) {
      this.dataframe.operationDuration = operationDuration;
    }

    const experiment = window.Experiment;
    this.dataframe.participantDefaultStatus = experiment.getState().get("participantDefaultStatus");
    this.dataframe.partnerCyberballLowStatus = experiment.getState().get("partnerCyberballLowStatus");
    this.dataframe.partnerCyberballHighStatus = experiment.getState().get("partnerCyberballHighStatus");
    this.dataframe.partnerOneLowStatus = experiment.getState().get("partnerOneLowStatus");
    this.dataframe.partnerOneHighStatus = experiment.getState().get("partnerOneHighStatus");
    this.dataframe.partnerTwoLowStatus = experiment.getState().get("partnerTwoLowStatus");
    this.dataframe.partnerTwoHighStatus = experiment.getState().get("partnerTwoHighStatus");
    this.dataframe.partnerThreeLowStatus = experiment.getState().get("partnerThreeLowStatus");
    this.dataframe.partnerThreeHighStatus = experiment.getState().get("partnerThreeHighStatus");

    this.callback();
  }

  /**
   * Record the responses to the DASS-21 questionnaire
   * @param {number[]} responses response to each question, 0-3, or -1 if unanswered
   */
  public dass(responses: number[]): void {
    consola.debug("DASS responses:", responses);
    this.dataframe.questionnaireResponsesDASS = responses;
    this.callback();
  }

  /**
   * Record the responses to the social media usage questionnaire ('Screentime' screen)
   * @param {number} weekdayTime weekday usage, 1-9
   * @param {number} weekendTime weekend usage, 1-9
   */
  public screentime(weekdayTime: number, weekendTime: number): void {
    consola.debug("Screentime responses:", weekdayTime, weekendTime);
    this.dataframe.questionnaireResponsesScreentime = [weekdayTime, weekendTime];
    this.callback();
  }

  /**
   * Record the responses to the demographics questionnaire
   * @param {number} age age, or 0 if not a number
   * @param {string} genderIdentity selected option, or the self-description
   * @param {string} ethnicity selected option, or the description given for "Other ethnic group"
   * @param {string} householdIncome selected income range
   * @param {string} education selected education level
   * @param {boolean} socialMediaDaily whether social media is used every day or most days
   * @param {string} socialMediaPlatforms platforms used, separated by ", "
   */
  public demographics(
    age: number,
    genderIdentity: string,
    ethnicity: string,
    householdIncome: string,
    education: string,
    socialMediaDaily: boolean,
    socialMediaPlatforms: string
  ): void {
    consola.debug(
      "Demographics responses:",
      age,
      genderIdentity,
      ethnicity,
      householdIncome,
      education,
      socialMediaDaily,
      socialMediaPlatforms
    );
    this.dataframe.questionnaireResponsesDemographicsAge = age;
    this.dataframe.questionnaireResponsesDemographicsGender = genderIdentity;
    this.dataframe.questionnaireResponsesDemographicsEthnicity = ethnicity;
    this.dataframe.questionnaireResponsesDemographicsHouseholdIncome = householdIncome;
    this.dataframe.questionnaireResponsesDemographicsEducation = education;
    this.dataframe.questionnaireResponsesDemographicsSocialMediaDaily = socialMediaDaily;
    this.dataframe.questionnaireResponsesDemographicsSocialMediaPlatforms = socialMediaPlatforms;
    this.callback();
  }

  /**
   * Record the results of the Cyberball game
   * @param {number} tossCount number of throws by all players
   * @param {number} participantTossCount number of throws by the participant
   * @param {number} participantCatchCount number of throws to the participant
   */
  public cyberball(tossCount: number, participantTossCount: number, participantCatchCount: number): void {
    consola.debug("Cyberball statistics:", tossCount, participantTossCount, participantCatchCount);
    this.dataframe.cyberballTossCount = tossCount;
    this.dataframe.cyberballParticipantCatchCount = participantCatchCount;
    this.dataframe.cyberballParticipantTossCount = participantTossCount;
    this.callback();
  }
}

export default Handler;
