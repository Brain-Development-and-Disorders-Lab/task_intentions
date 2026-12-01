/**
 * @file `Summary` screen, shown after stage three. Shows the participant's avatar and total points.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import React, { FC, ReactElement, useState } from "react";
import { Box, Button, Heading, Keyboard, Layer, WorldMap } from "grommet";
import { LinkNext } from "grommet-icons";
import Confetti from "react-confetti";
import type { Screens } from "types";
import Card from "src/view/components/Card";
import { Configuration } from "src/configuration";
import { calculatePoints } from "src/util";
import useWindowSize from "react-use/lib/useWindowSize";
import { BINDINGS } from "src/bindings";

/**
 * Show the participant's total points across the three stages, including the bonus for correct guesses in stage two
 * @param {Screens.Summary} props `handler`, called when the participant continues
 * @return {ReactElement}
 */
const Summary: FC<Screens.Summary> = (props: Screens.Summary): ReactElement => {
  const experiment = window.Experiment;
  const participantAvatar: number = experiment.getState().get("participantAvatar");

  const totalParticipantPoints =
    calculatePoints("playerChoice", "playerPoints_selected") +
    calculatePoints("playerChoice2", "playerPoints_selected") +
    calculatePoints("playerGuess", "playerPoints_selected");

  const participantPoints = totalParticipantPoints.toString();

  const { width, height } = useWindowSize();
  const [runConfetti, setRunConfetti] = useState(true);

  /**
   * Continue when `SELECT` is pressed, if `useButtonInput` is enabled
   * @param {React.KeyboardEvent<HTMLElement>} event the key press
   */
  const inputHandler = (event: React.KeyboardEvent<HTMLElement>) => {
    if (!Configuration.manipulations.useButtonInput) return;

    // Ignore auto-repeat from a held key
    if (event.repeat) return;
    event.preventDefault();

    if (event.key.toString() === BINDINGS.SELECT) {
      props.handler();
    }
  };

  return (
    <Keyboard onKeyDown={inputHandler} target={"document"}>
      <Confetti width={width} height={height} run={runConfetti} />
      <WorldMap color="map" fill="horizontal" />
      <Layer plain>
        <Box justify={"center"} align={"center"} gap={"small"}>
          <Heading level="1" fill alignSelf="center" margin={"xsmall"}>
            Summary
          </Heading>

          <Box width={"medium"} margin={"xsmall"}>
            <Card
              gridArea="participantArea"
              name="You"
              avatar={Configuration.avatars.names.participant[participantAvatar]}
              points={participantPoints}
            />
          </Box>

          <Box
            margin={"none"}
            pad={"none"}
            border={{
              color: Configuration.manipulations.useButtonInput ? "selectedElement" : "transparent",
              size: "large",
            }}
            style={Configuration.manipulations.useButtonInput ? { borderRadius: "36px " } : {}}
            round
          >
            <Button
              primary
              color="button"
              label="Continue"
              icon={<LinkNext />}
              reverse
              onClick={() => {
                setRunConfetti(false);

                props.handler();
              }}
            />
          </Box>
        </Box>
      </Layer>
    </Keyboard>
  );
};

export default Summary;
