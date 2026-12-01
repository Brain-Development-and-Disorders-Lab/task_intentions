/**
 * @file `Character` component. A clickable avatar used by the `SelectAvatar` screen.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import React, { FC, ReactElement } from "react";
import Avatar from "boring-neutral-avatars";
import { Box } from "grommet";
import { AvatarStyles, Components } from "types";
import { Configuration } from "src/configuration";

/**
 * Show a clickable avatar. The `selected` CSS class enlarges and raises it when `state` equals `name`.
 * @param {Components.Character} props `name`, used for the avatar and its element ID, `size` in pixels, `state`, the
 * selected avatar name, `setState`, called with `name` on click, and an optional `border`
 * @return {ReactElement}
 */
const Character: FC<Components.Character> = (props: Components.Character): ReactElement => {
  return (
    <Box
      id={`avatar-${props.name}`}
      round={{ size: "50%" }}
      border={props.border}
      className={props.name === props.state ? "selectable selected" : "selectable"}
      onClick={() => {
        props.setState(props.name);
      }}
    >
      <Avatar
        size={props.size}
        name={props.name}
        variant={Configuration.avatars.variant as AvatarStyles}
        colors={Configuration.avatars.colours}
      />
    </Box>
  );
};

export default Character;
