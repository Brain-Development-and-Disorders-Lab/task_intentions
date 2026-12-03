/**
 * @file `Agency` questionnaire screen. Asks how much the participant believed the partners were real, on a 0-100
 * slider, and passes the value to `Handler.agency`.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import React, { FC, ReactElement, useState } from "react";
import { Box, Button, Keyboard, Paragraph } from "grommet";
import { LinkNext } from "grommet-icons";
import Slider from "src/view/components/Slider";
import type { Screens } from "types";
import { Configuration } from "src/configuration";
import { BINDINGS } from "src/bindings";

const SLIDER_DEFAULT = 50;

/**
 * Show the question and slider. Continue is enabled once the slider has been moved.
 *
 * With `useButtonInput`, `selectedElementIndex` is the highlighted element (0: slider, 1: Continue). `SELECT` on the
 * slider toggles `elementFocused`. While focused, `PREVIOUS` and `NEXT` change the value by 1; otherwise they move the
 * highlight.
 * @param {Screens.Agency} props `handler`, called with the slider value
 * @return {ReactElement}
 */
const Agency: FC<Screens.Agency> = (props: Screens.Agency): ReactElement => {
  const [sliderMoved, setSliderMoved] = useState(false);
  const [sliderValue, setSliderValue] = useState(SLIDER_DEFAULT);

  const [selectedElementIndex, setSelectedElementIndex] = useState(0);
  const [elementFocused, setElementFocused] = useState(false);

  /**
   * Handle the button box keys when `useButtonInput` is enabled
   * @param {React.KeyboardEvent<HTMLElement>} event the key press
   */
  const inputHandler = (event: React.KeyboardEvent<HTMLElement>) => {
    if (!Configuration.manipulations.useButtonInput) return;

    // Allow a held key only while the slider is focused
    if (!elementFocused && event.repeat) return;
    event.preventDefault();

    if (event.key.toString() === BINDINGS.NEXT || event.key.toString() === BINDINGS.PREVIOUS) {
      if (elementFocused && selectedElementIndex === 0) {
        if (event.key.toString() === BINDINGS.NEXT) {
          setSliderValue(sliderValue + 1 <= 100 ? sliderValue + 1 : 100);
        } else if (event.key.toString() === BINDINGS.PREVIOUS) {
          setSliderValue(sliderValue - 1 >= 0 ? sliderValue - 1 : 0);
        }
        setSliderMoved(true);
      } else {
        if (event.key.toString() === BINDINGS.NEXT) {
          setSelectedElementIndex(selectedElementIndex + 1 < 2 ? selectedElementIndex + 1 : 1);
        } else if (event.key.toString() === BINDINGS.PREVIOUS) {
          setSelectedElementIndex(selectedElementIndex - 1 >= 0 ? selectedElementIndex - 1 : 0);
        }
      }
    } else if (event.key.toString() === BINDINGS.SELECT) {
      if (selectedElementIndex !== 1) {
        setElementFocused(!elementFocused);
      } else if (sliderMoved) {
        props.handler(sliderValue);
      }
    }
  };

  return (
    <Keyboard onKeyDown={inputHandler} target={"document"}>
      <Box
        justify={"center"}
        align={"center"}
        gap={"small"}
        style={{ maxWidth: "50%", margin: "auto" }}
        animation={["fadeIn"]}
      >
        <Paragraph margin="small" size="large" fill>
          Some labs use deception. For our own purposes, it is helpful to know to what extent you believed that the
          other partners really existed.
        </Paragraph>
        <Paragraph margin="small" size="large" fill>
          I believe I played with real partners.
        </Paragraph>
        <Box
          pad={"xsmall"}
          border={{
            color:
              Configuration.manipulations.useButtonInput && selectedElementIndex === 0 && !elementFocused
                ? "selectedElement"
                : "transparent",
            size: "large",
          }}
          round
        >
          <Slider
            min={0}
            max={100}
            value={sliderValue}
            setValue={setSliderValue}
            leftLabel="Disagree"
            rightLabel="Agree"
            onChange={() => {
              setSliderMoved(true);
            }}
            isFocused={selectedElementIndex === 0 && elementFocused}
          />
        </Box>

        <Box
          margin={"none"}
          pad={"none"}
          border={{
            color:
              Configuration.manipulations.useButtonInput && selectedElementIndex === 1
                ? "selectedElement"
                : "transparent",
            size: "large",
          }}
          style={
            Configuration.manipulations.useButtonInput && selectedElementIndex === 1 ? { borderRadius: "36px " } : {}
          }
          round
        >
          <Button
            primary
            color="button"
            label="Continue"
            disabled={!sliderMoved}
            icon={<LinkNext />}
            reverse
            onClick={() => {
              props.handler(sliderValue);
            }}
          />
        </Box>
      </Box>
    </Keyboard>
  );
};

export default Agency;
