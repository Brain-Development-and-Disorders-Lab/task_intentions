/**
 * @file `Status` component. A low-to-high bar with markers for the participant's and the partner's social status.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import React, { FC, ReactElement, useState } from "react";
import { Box, Text } from "grommet";
import Avatar from "boring-neutral-avatars";
import type { AvatarStyles, Components } from "types";
import { Configuration } from "src/configuration";

/**
 * Show the status bar. Each marker is placed at its status as a percentage of the bar width. The status values are
 * read once, when the component mounts.
 * @param {Components.Status} props `participantStatus` and `partnerStatus` (0-100), `isPractice`, which uses the
 * "example" partner avatar, and `hidePartner`, which hides the partner marker
 * @return {ReactElement}
 */
const Status: FC<Components.Status> = (props: Components.Status): ReactElement => {
  const [participantStatus] = useState(props.participantStatus);
  const [partnerStatus] = useState(props.partnerStatus);

  const experiment = window.Experiment;
  const participantAvatarName = Configuration.avatars.names.participant[experiment.getState().get("participantAvatar")];
  const partnerAvatarName =
    props.isPractice === true
      ? "example"
      : Configuration.avatars.names.partner[experiment.getState().get("partnerAvatar")];

  return (
    <Box align="center" direction="column" gap="xsmall" width="medium" margin="small">
      <Box width="100%" height="62px" style={{ position: "relative" }} margin={{ bottom: "xsmall" }}>
        {/* Participant avatar and arrow */}
        <Box
          align="center"
          style={{
            position: "absolute",
            left: `${participantStatus}%`,
            top: 0,
            transform: "translateX(-50%)",
            zIndex: 2,
          }}
        >
          <Text size="xsmall" textAlign="center" weight="bold">
            You
          </Text>
          <Avatar
            size={40}
            name={participantAvatarName}
            variant={Configuration.avatars.variant as AvatarStyles}
            colors={Configuration.avatars.colours}
          />
          <Box as="svg" width="12px" height="10px" style={{ display: "block" }} margin={{ top: "xxsmall" }}>
            <polygon points="6,10 0,0 12,0" fill="#89C2D9" />
          </Box>
        </Box>

        {/* Partner avatar and arrow */}
        {!props.hidePartner && (
          <Box
            align="center"
            style={{
              position: "absolute",
              left: `${partnerStatus}%`,
              top: 0,
              transform: "translateX(-50%)",
              zIndex: 2,
            }}
          >
            <Text size="xsmall" textAlign="center" weight="bold">
              Partner
            </Text>
            <Avatar
              size={40}
              name={partnerAvatarName}
              variant={Configuration.avatars.variant as AvatarStyles}
              colors={Configuration.avatars.colours}
            />
            <Box as="svg" width="12px" height="10px" style={{ display: "block" }} margin={{ top: "xxsmall" }}>
              <polygon points="6,10 0,0 12,0" fill="#89C2D9" />
            </Box>
          </Box>
        )}
      </Box>

      <Box width="100%" height="4px" background="#2A6F97" round="small" style={{ position: "relative" }} />

      <Box direction="row" justify="between" width="100%">
        <Text size="xsmall" textAlign="center" weight="bold">
          Low
        </Text>
        <Text size="xsmall" textAlign="center" weight="bold">
          High
        </Text>
      </Box>
    </Box>
  );
};

export default Status;
