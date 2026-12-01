/**
 * @file `Loaded` screen, shown after a `loading` screen. Shows the matched partner or partners, or the participant's
 * social standing.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import React, { FC, ReactElement } from "react";
import { Box, Button, Heading, Layer, Paragraph, WorldMap } from "grommet";
import { LinkNext } from "grommet-icons";
import Status from "src/view/components/Status";
import Avatar from "boring-neutral-avatars";
import type { Screens } from "types";
import consola from "consola";
import { Configuration } from "src/configuration";
import { generatePartnerID } from "src/util";

/**
 * Show the result of the preceding loading screen, depending on `state`:
 * - `matchingIntentions`: the partner's avatar. If `refreshPartner` is set (by a non-practice trial), the partner
 *   avatar index moves to the next partner, returning to the first after the last.
 * - `matchingCyberball`: two avatars, using new random IDs stored as `cyberballPartnerAID` and `cyberballPartnerBID`.
 * - `social`: the participant's status bar, with a Continue button that calls the handler.
 * - otherwise: a completion message.
 * The `social` state is ended by the participant. The others are ended by the timeout set in `ScreenPropFactory`.
 * @param {Screens.Loaded} props `state` and, for the `social` state, `handler`
 * @return {ReactElement}
 */
const Loaded: FC<Screens.Loaded> = (props: Screens.Loaded): ReactElement => {
  const experiment = window.Experiment;
  const currentPartner = experiment.getState().get("partnerAvatar");
  const state = props.state;

  if (state === "matchingIntentions") {
    if (experiment.getState().get("refreshPartner") === true) {
      if (currentPartner + 1 === Configuration.avatars.names.partner.length) {
        consola.warn("Original partner used");
        experiment.getState().set("partnerAvatar", 0);
      } else {
        experiment.getState().set("partnerAvatar", currentPartner + 1);
      }
    }

    const partnerAvatar = experiment.getState().get("partnerAvatar");

    return (
      <>
        <WorldMap color="map" fill="horizontal" />
        <Layer plain full>
          <Box justify="center" align="center" gap="small" responsive fill>
            <Heading>Partner found!</Heading>
            <Avatar
              size={240}
              name={Configuration.avatars.names.partner[partnerAvatar]}
              variant={Configuration.avatars.variant as "beam"}
              colors={Configuration.avatars.colours}
            />
          </Box>
        </Layer>
      </>
    );
  } else if (state === "matchingCyberball") {
    const partnerAID = generatePartnerID();
    const partnerBID = generatePartnerID();
    experiment.getState().set("cyberballPartnerAID", partnerAID);
    experiment.getState().set("cyberballPartnerBID", partnerBID);

    return (
      <>
        <WorldMap color="map" fill="horizontal" />
        <Layer plain full>
          <Box justify="center" align="center" gap="small" responsive fill>
            <Heading>Partners found!</Heading>
            <Box direction="row" gap="medium">
              <Avatar
                size={180}
                name={partnerAID}
                variant={Configuration.avatars.variant as "beam"}
                colors={Configuration.avatars.colours}
              />
              <Avatar
                size={180}
                name={partnerBID}
                variant={Configuration.avatars.variant as "beam"}
                colors={Configuration.avatars.colours}
              />
            </Box>
          </Box>
        </Layer>
      </>
    );
  } else if (state === "social") {
    return (
      <>
        <Layer plain full>
          <Box justify="center" align="center" gap="small" responsive fill>
            <Status
              participantStatus={experiment.getState().get("participantDefaultStatus")}
              partnerStatus={0}
              hidePartner
            />
            <Box style={{ maxWidth: "50%" }}>
              <Paragraph margin="small" size="large" textAlign="center" fill>
                This is where you rank in comparison to other players, from low standing to high standing.
              </Paragraph>
            </Box>
            <Button
              primary
              color="button"
              label="Continue"
              icon={<LinkNext />}
              reverse
              onClick={() => {
                props.handler();
              }}
            />
          </Box>
        </Layer>
      </>
    );
  } else {
    return (
      <>
        <WorldMap color="map" fill="horizontal" />
        <Layer plain full>
          <Box justify="center" align="center" gap="small" responsive fill>
            <Heading>Loading completed.</Heading>
          </Box>
        </Layer>
      </>
    );
  }
};

export default Loaded;
