/**
 * @file `Card` component. Shows a player's name, avatar, and points, used for the participant and the partner in
 * the `Trial` and `Summary` screens.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import React, { FC, ReactElement } from "react";
import { Box, Heading } from "grommet";
import type { AvatarStyles, Components } from "types";
import TextTransition, { presets } from "react-text-transition";
import Avatar from "boring-neutral-avatars";
import { Configuration } from "src/configuration";
import { Money } from "grommet-icons";

/**
 * Show a player's name, avatar, and points. A change in `points` is animated.
 * @param {Components.Card} props `gridArea`, the grid area to place the card in, `name`, `avatar`, the name used to
 * generate the avatar, and `points`, the text shown beside the coin icon
 * @return {ReactElement}
 */
const Card: FC<Components.Card> = (props: Components.Card): ReactElement => {
  return (
    <Box
      gridArea={props.gridArea}
      background="avatarBackground"
      round
      direction="column"
      id="playerInfo"
      margin={{ left: "small", right: "small" }}
      align="center"
      justify="center"
    >
      <Heading level={1}>{props.name}</Heading>

      <Box animation={["pulse"]}>
        <Avatar
          size={128}
          name={props.avatar}
          variant={Configuration.avatars.variant as AvatarStyles}
          colors={Configuration.avatars.colours}
        />
      </Box>

      <Heading level={1}>
        <Box direction="row" gap="xsmall" height="64px">
          <Money size="large" color="pointsIconBackground" />
          <TextTransition text={props.points} springConfig={presets.gentle} inline />
        </Box>
      </Heading>
    </Box>
  );
};

export default Card;
