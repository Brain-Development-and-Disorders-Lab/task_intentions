/**
 * @file `Loading` screen. Shows a spinner and a message for the current state, and optionally waits for the WebR
 * setup or the partner model. Screens that wait for neither are ended by the timeout set in `ScreenPropFactory`.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import React, { FC, ReactElement, useEffect } from "react";
import type { Screens } from "types";

import { Box, Heading, Layer, Spinner, WorldMap } from "grommet";
import { endWithError, getMatchingDuration, getModelInput } from "src/util";

/**
 * Wait for a number of milliseconds
 * @param {number} duration the time to wait, in ms
 * @return {Promise<void>} resolves after `duration`
 */
const wait = (duration: number): Promise<void> => new Promise(resolve => setTimeout(resolve, duration));

/**
 * Show a loading message. With `runComputeSetup`, wait for the WebR setup, then call the handler. With
 * `runComputeOperation`, wait for the partner model and the matching time (`getMatchingDuration`), store the partner
 * choices in the experiment state as `partnerChoices`, then call the handler. If WebR fails, end the experiment with
 * an error instead.
 * @param {Screens.Loading} props `state`, `runComputeSetup`, `runComputeOperation`, and `handler`, called with
 * whether to store the model parameters, the participant and partner parameters, and the setup and model durations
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
      default:
        return "Experiment Loading...";
    }
  };

  /**
   * Wait for the WebR setup, started in `src/index.tsx`
   * @return {Promise<void>}
   */
  const runComputeSetup = async (): Promise<void> => {
    const setupDuration = await window.Compute.setup();
    props.handler?.(false, [], [], setupDuration, 0);
  };

  /**
   * Wait for the partner model, started in `src/index.tsx`, and the matching time
   * @return {Promise<void>}
   */
  const runComputeOperation = async (): Promise<void> => {
    const [result] = await Promise.all([window.Compute.runModel(getModelInput()), wait(getMatchingDuration())]);
    experiment.getState().set("partnerChoices", result.partnerChoices);
    props.handler?.(true, result.participantParameters, result.partnerParameters, 0, result.duration);
  };

  // Start waiting once, when the screen mounts
  useEffect(() => {
    if (props.runComputeOperation) {
      runComputeOperation().catch(endWithError);
    } else if (props.runComputeSetup) {
      runComputeSetup().catch(endWithError);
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
