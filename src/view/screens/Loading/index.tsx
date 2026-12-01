/**
 * @file `Loading` screen. Shows a spinner and a message for the current state, and optionally sets up WebR or runs the
 * partner model. Screens that run neither are ended by the timeout set in `ScreenPropFactory`.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import React, { FC, ReactElement, useEffect } from "react";
import type { Dataframe, Screens } from "types";

declare const jsPsych: any;

import consola from "consola";
import { Box, Heading, Layer, Spinner, WorldMap } from "grommet";

// Minimum time the screen is shown while setting up WebR, and while running the model
const MIN_SETUP_DURATION = 10000; // 10 seconds
const MIN_OPERATION_DURATION = 12000; // 12 seconds

/**
 * Show a loading message. With `runComputeSetup`, set up WebR and then call the handler. With `runComputeOperation`,
 * if WebR is ready, run the partner model on the `playerChoice` trials, store the partner choices in the experiment
 * state as `partnerChoices`, and then call the handler.
 * @param {Screens.Loading} props `state`, `runComputeSetup`, `runComputeOperation`, and `handler`, called with
 * whether to store the model parameters, the participant and partner parameters, and the setup and operation durations
 * @return {ReactElement}
 */
const Loading: FC<Screens.Loading> = (props: Screens.Loading): ReactElement => {
  const experiment = window.Experiment;

  /**
   * Get the message for the loading state
   * @return {string}
   */
  const getLoadingText = (): string => {
    switch (props.state) {
      case "matchingIntentions":
        return "Finding you a partner...";
      case "matchingCyberball":
        return "Finding you partners...";
      case "social":
        return "Generating relative social standing...";
      case "default":
        return "Experiment Loading...";
      default:
        return "Experiment Loading...";
    }
  };

  /**
   * Set up WebR, then finish loading after at least `MIN_SETUP_DURATION`
   * @return {Promise<void>}
   */
  const runComputeSetup = async () => {
    const startTime = performance.now();
    await window.Compute.setup();
    consola.success("Compute setup complete");
    const endTime = performance.now();
    if (endTime - startTime < MIN_SETUP_DURATION) {
      const duration = MIN_SETUP_DURATION - (endTime - startTime);
      consola.info(`Applying delay of ${duration}ms to complete setup...`);
      setTimeout(() => {
        finishLoading(false, [], [], endTime - startTime, 0);
      }, duration);
    } else {
      finishLoading(false, [], [], endTime - startTime, 0);
    }
  };

  /**
   * Run the partner model on the participant's `playerChoice` trials, store the partner choices, then finish
   * loading after at least `MIN_OPERATION_DURATION`. Ends the experiment with an error if the result contains no
   * partner choices.
   * @return {Promise<void>}
   */
  const runComputeOperation = async () => {
    const startTime = performance.now();
    consola.info(`Collating data...`);
    const collection: Dataframe[] = jsPsych.data
      .get()
      .filter({
        display: "playerChoice",
      })
      .values();

    consola.debug(`'dataCollection' containing trials with 'display' = 'playerChoice':`, collection);

    // Format the trials as the rows expected by the R model
    const requestData = [];
    for (const row of collection) {
      requestData.push({
        ID: "NA",
        Trial: row.trial_number,
        ppt1: row.playerPoints_option1,
        par1: row.partnerPoints_option1,
        ppt2: row.playerPoints_option2,
        par2: row.partnerPoints_option2,
        Ac: row.selectedOption_player,
        Phase: 1,
      });
    }
    consola.debug(`Request data 'requestData':`, requestData);

    consola.info(`Running model computation...`);
    const response = await window.Compute.submit(requestData);

    try {
      const participantParameters = response.participantParameters;

      const partnerParameters = response.partnerParameters;
      const partnerChoices = response.partnerChoices;

      if (partnerChoices.length > 0) {
        experiment.getState().set("partnerChoices", partnerChoices);

        // Finish loading after at least `MIN_OPERATION_DURATION`
        const endTime = performance.now();
        if (endTime - startTime < MIN_OPERATION_DURATION) {
          const duration = MIN_OPERATION_DURATION - (endTime - startTime);
          consola.info(`Applying delay of ${duration}ms to complete operation...`);
          setTimeout(() => {
            finishLoading(true, participantParameters, partnerParameters, 0, endTime - startTime);
          }, duration);
        } else {
          finishLoading(true, participantParameters, partnerParameters, 0, endTime - startTime);
        }
      } else {
        consola.warn(`Phase data appears to be incomplete`);
        experiment.invokeError(new Error("Incomplete response from server"));
      }
    } catch (error) {
      consola.warn(`Error occurred when extracting content:`, error);
      experiment.invokeError(new Error("Error extracting content"));
    }
  };

  /**
   * Pass the results to the handler, if one is given
   * @param {boolean} storeParameters whether the handler should record the model parameters
   * @param {number[]} participantParameters participant's model parameters
   * @param {number[]} partnerParameters partner's model parameters
   * @param {number} setupDuration duration of the WebR setup in ms, 0 if not run
   * @param {number} operationDuration duration of the model operation in ms, 0 if not run
   */
  const finishLoading = (
    storeParameters: boolean,
    participantParameters: number[],
    partnerParameters: number[],
    setupDuration: number,
    operationDuration: number
  ) => {
    if (props.handler) {
      props.handler(storeParameters, participantParameters, partnerParameters, setupDuration, operationDuration);
    }
  };

  // Run the WebR setup or the model once, when the screen mounts
  useEffect(() => {
    if (props.runComputeOperation && window.Compute.isReady()) {
      runComputeOperation();
    } else if (props.runComputeSetup) {
      runComputeSetup();
    }
  }, []);

  return (
    <>
      <WorldMap color="map" fill="horizontal" />
      <Layer plain full>
        <Box justify="center" align="center" gap="small" fill>
          <Heading level="1" fill>
            {getLoadingText()}
          </Heading>
          <Spinner size="large" color="avatarBackground" />
        </Box>
      </Layer>
    </>
  );
};

export default Loading;
