/**
 * @file `Inference` questionnaire screen, shown after stage two. Asks, on two 0-100 sliders, how far the partner's
 * decisions were driven by earning points and by reducing the participant's bonus, and passes both values to
 * `Handler.inference`.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import React, { FC, ReactElement, useState } from "react";
import { Box, Button, Keyboard, Paragraph } from "grommet";
import { LinkNext } from "grommet-icons";
import type { Screens } from "types";
import Slider from "src/view/components/Slider";
import { BINDINGS } from "src/bindings";
import { Configuration } from "src/configuration";

const SLIDER_DEFAULT = 50;

/**
 * Show the two questions and sliders. Continue is enabled once both sliders have been moved.
 *
 * With `useButtonInput`, `selectedElementIndex` is the highlighted element (0: first slider, 1: second slider,
 * 2: Continue). `SELECT` on a slider toggles `elementFocused`. While focused, `PREVIOUS` and `NEXT` change the value
 * by 1; otherwise they move the highlight.
 * @param {Screens.Inference} props `handler`, called with the first and second slider values
 * @return {ReactElement}
 */
const Inference: FC<Screens.Inference> = (props: Screens.Inference): ReactElement => {
  const [firstMoved, setFirstMoved] = useState(false);
  const [firstValue, setFirstValue] = useState(SLIDER_DEFAULT);

  const [secondMoved, setSecondMoved] = useState(false);
  const [secondValue, setSecondValue] = useState(SLIDER_DEFAULT);

  const [selectedElementIndex, setSelectedElementIndex] = useState(0);
  const [elementFocused, setElementFocused] = useState(false);

  /**
   * Handle the button box keys when `useButtonInput` is enabled
   * @param {React.KeyboardEvent<HTMLElement>} event the key press
   */
  const inputHandler = (event: React.KeyboardEvent<HTMLElement>) => {
    if (!Configuration.manipulations.useButtonInput) return;

    // Allow a held key only while a slider is focused
    if (!elementFocused && event.repeat) return;
    event.preventDefault();

    if (event.key.toString() === BINDINGS.NEXT || event.key.toString() === BINDINGS.PREVIOUS) {
      if (elementFocused) {
        if (selectedElementIndex === 0) {
          if (event.key.toString() === BINDINGS.NEXT) {
            setFirstValue(firstValue + 1 <= 100 ? firstValue + 1 : 100);
          } else if (event.key.toString() === BINDINGS.PREVIOUS) {
            setFirstValue(firstValue - 1 >= 0 ? firstValue - 1 : 0);
          }
          setFirstMoved(true);
        } else if (selectedElementIndex === 1) {
          if (event.key.toString() === BINDINGS.NEXT) {
            setSecondValue(secondValue + 1 <= 100 ? secondValue + 1 : 100);
          } else if (event.key.toString() === BINDINGS.PREVIOUS) {
            setSecondValue(secondValue - 1 >= 0 ? secondValue - 1 : 0);
          }
          setSecondMoved(true);
        }
      } else {
        if (event.key.toString() === BINDINGS.NEXT) {
          setSelectedElementIndex(selectedElementIndex + 1 < 3 ? selectedElementIndex + 1 : 2);
        } else if (event.key.toString() === BINDINGS.PREVIOUS) {
          setSelectedElementIndex(selectedElementIndex - 1 >= 0 ? selectedElementIndex - 1 : 0);
        }
      }
    } else if (event.key.toString() === BINDINGS.SELECT) {
      if (selectedElementIndex !== 2) {
        setElementFocused(!elementFocused);
      } else if (firstMoved && secondMoved) {
        props.handler(firstValue, secondValue);
      }
    }
  };

  return (
    <Keyboard onKeyDown={inputHandler} target={"document"}>
      <Box
        justify="between"
        align="center"
        gap="small"
        style={{ maxWidth: "50%", margin: "auto" }}
        height={{ max: "75vh" }}
        width={"xlarge"}
        animation={["fadeIn"]}
      >
        <Paragraph margin="small" size="large" fill>
          Please use the slider below to indicate the extent to which you believe your partner&apos;s decisions are
          driven by their desire to earn points in this game.
        </Paragraph>
        <Box
          border={{
            color:
              Configuration.manipulations.useButtonInput && selectedElementIndex === 0 && !elementFocused
                ? "selectedElement"
                : "transparent",
            size: "large",
          }}
          pad={"xsmall"}
          round
        >
          <Slider
            min={0}
            max={100}
            value={firstValue}
            setValue={setFirstValue}
            leftLabel="Not at all"
            rightLabel="Totally"
            onChange={() => {
              setFirstMoved(true);
            }}
            isFocused={selectedElementIndex === 0 && elementFocused}
          />
        </Box>

        <Paragraph margin="small" size="large" fill>
          Please use the slider below to indicate the extent to which you believe your partner&apos;s decisions are
          driven by their desire to reduce your bonus in this game.
        </Paragraph>
        <Box
          border={{
            color:
              Configuration.manipulations.useButtonInput && selectedElementIndex === 1 && !elementFocused
                ? "selectedElement"
                : "transparent",
            size: "large",
          }}
          pad={"xsmall"}
          round
        >
          <Slider
            min={0}
            max={100}
            value={secondValue}
            setValue={setSecondValue}
            leftLabel="Not at all"
            rightLabel="Totally"
            onChange={() => {
              setSecondMoved(true);
            }}
            isFocused={selectedElementIndex === 1 && elementFocused}
          />
        </Box>

        <Box
          margin={"none"}
          pad={"none"}
          border={{
            color:
              Configuration.manipulations.useButtonInput && selectedElementIndex === 2
                ? "selectedElement"
                : "transparent",
            size: "large",
          }}
          style={
            Configuration.manipulations.useButtonInput && selectedElementIndex === 2 ? { borderRadius: "36px " } : {}
          }
          round
        >
          <Button
            primary
            color="button"
            label="Continue"
            disabled={!firstMoved || !secondMoved}
            icon={<LinkNext />}
            reverse
            onClick={() => {
              props.handler(firstValue, secondValue);
            }}
          />
        </Box>
      </Box>
    </Keyboard>
  );
};

export default Inference;
