/**
 * @file `StatusPreview` screen, shown before a stage that displays social status. Shows the partner's avatar and the
 * status bar for the participant and the partner.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import React, { FC, ReactElement } from "react";
import { Box, Button, Layer, Paragraph } from "grommet";
import { LinkNext } from "grommet-icons";
import Status from "src/view/components/Status";
import Avatar from "boring-neutral-avatars";
import type { Screens } from "types";
import { Configuration } from "src/configuration";

/**
 * Show the partner's avatar and status for the next stage
 * @param {Screens.StatusPreview} props `nextPhase`, which selects the partner status values to use,
 * `isPreviewPartnerHighStatus`, which selects the high or low value, and `handler`, called on Continue
 * @return {ReactElement}
 */
const StatusPreview: FC<Screens.StatusPreview> = (props: Screens.StatusPreview): ReactElement => {
  const experiment = window.Experiment;

  let partnerStatus = 0;
  if (props.nextPhase === "cyberball") {
    partnerStatus = props.isPreviewPartnerHighStatus
      ? experiment.getState().get("partnerCyberballHighStatus")
      : experiment.getState().get("partnerCyberballLowStatus");
  } else if (props.nextPhase === "phaseOne") {
    partnerStatus = props.isPreviewPartnerHighStatus
      ? experiment.getState().get("partnerOneHighStatus")
      : experiment.getState().get("partnerOneLowStatus");
  } else if (props.nextPhase === "phaseTwo") {
    partnerStatus = props.isPreviewPartnerHighStatus
      ? experiment.getState().get("partnerTwoHighStatus")
      : experiment.getState().get("partnerTwoLowStatus");
  } else if (props.nextPhase === "phaseThree") {
    partnerStatus = props.isPreviewPartnerHighStatus
      ? experiment.getState().get("partnerThreeHighStatus")
      : experiment.getState().get("partnerThreeLowStatus");
  }

  const partnerAvatar = Configuration.avatars.names.partner[experiment.getState().get("partnerAvatar")];

  return (
    <Layer plain full>
      <Box justify="center" align="center" gap="small" responsive fill>
        <Paragraph margin="small" size="large" fill>
          In this phase you will be able to see your partner&apos;s social standing.
        </Paragraph>
        <Avatar
          size={100}
          name={partnerAvatar}
          variant={Configuration.avatars.variant as "beam"}
          colors={Configuration.avatars.colours}
        />
        <Status
          participantStatus={experiment.getState().get("participantDefaultStatus")}
          partnerStatus={partnerStatus}
        />
        <Paragraph margin="small" size="large" fill>
          Their ID has been hidden to preserve anonymity.
        </Paragraph>
        <Button
          a11yTitle="Continue"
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
  );
};

export default StatusPreview;
