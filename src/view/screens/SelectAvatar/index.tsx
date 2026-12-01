/**
 * @file `SelectAvatar` screen. The participant chooses one of the participant avatars in
 * `Configuration.avatars.names.participant`, and the index is passed to `Handler.selection`.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import React, { FC, ReactElement, useState } from "react";
import { Box, Button, Heading, Keyboard } from "grommet";
import { LinkNext } from "grommet-icons";
import type { Screens } from "types";
import { Configuration } from "src/configuration";
import Character from "src/view/components/Character";
import { BINDINGS } from "src/bindings";

/**
 * Show the participant avatars. With the mouse, the participant clicks an avatar and then Continue. With
 * `useButtonInput`, `PREVIOUS` and `NEXT` cycle through the avatars and `SELECT` confirms, and there is no Continue
 * button.
 * @param {Screens.SelectAvatar} props `handler`, called with the selected avatar index
 * @return {ReactElement}
 */
const SelectAvatar: FC<Screens.SelectAvatar> = (props: Screens.SelectAvatar): ReactElement => {
  const experiment = window.Experiment;

  const avatars = Configuration.avatars.names.participant;

  const [selectedAvatarName, setSelectedAvatarName] = useState("none");
  const [selectedAvatarIndex, setSelectedAvatarIndex] = useState(experiment.getState().get("participantAvatar") || 0);

  /**
   * Handle the button box keys when `useButtonInput` is enabled. The highlighted index is also written to
   * `participantAvatar` in the experiment state.
   * @param {React.KeyboardEvent<HTMLElement>} event the key press
   */
  const inputHandler = (event: React.KeyboardEvent<HTMLElement>) => {
    if (!Configuration.manipulations.useButtonInput) return;

    // Ignore auto-repeat from a held key
    if (event.repeat) return;
    event.preventDefault();

    let selectedIndex = experiment.getState().get("participantAvatar") || 0;
    if (event.key.toString() === BINDINGS.NEXT) {
      if (selectedIndex + 1 > avatars.length - 1) {
        selectedIndex = 0;
      } else {
        selectedIndex = selectedIndex + 1;
      }
      experiment.getState().set("participantAvatar", selectedIndex);
      setSelectedAvatarIndex(selectedIndex);
      setSelectedAvatarName(avatars[selectedIndex]);
    } else if (event.key.toString() === BINDINGS.PREVIOUS) {
      if (selectedIndex - 1 < 0) {
        selectedIndex = avatars.length - 1;
      } else {
        selectedIndex = selectedIndex - 1;
      }
      experiment.getState().set("participantAvatar", selectedIndex);
      setSelectedAvatarIndex(selectedIndex);
      setSelectedAvatarName(avatars[selectedIndex]);
    } else if (event.key.toString() === BINDINGS.SELECT) {
      props.handler(selectedIndex);
    }
  };

  return (
    <Keyboard onKeyDown={inputHandler} target={"document"}>
      <Heading margin="medium" fill>
        Choose your Avatar!
      </Heading>

      <Box direction="row" align="center" justify="center" height="small" margin="medium" gap="medium">
        {avatars.map((avatar, i) => {
          return (
            <Box round={{ size: "50%" }} key={`container-${avatar}`}>
              <Character
                key={avatar}
                name={avatar}
                size={128} // Size is fixed at 128
                state={selectedAvatarName}
                setState={(avatarName: string) => {
                  setSelectedAvatarName(avatarName);
                  setSelectedAvatarIndex(i);
                }}
                border={
                  Configuration.manipulations.useButtonInput &&
                  selectedAvatarIndex === i && {
                    color: "selectedElement",
                    size: "large",
                  }
                }
              />
            </Box>
          );
        })}
      </Box>

      {!Configuration.manipulations.useButtonInput && (
        <Button
          id="select-avatar-button"
          primary
          color="button"
          label="Continue"
          disabled={selectedAvatarName === "none"}
          margin="medium"
          icon={<LinkNext />}
          reverse
          onClick={() => {
            props.handler(selectedAvatarIndex);
          }}
        />
      )}
    </Keyboard>
  );
};

export default SelectAvatar;
