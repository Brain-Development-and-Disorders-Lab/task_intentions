/**
 * @file `Classification` questionnaire screen, shown after stage two. Asks what the partner was trying to do, with
 * three options, and passes the selected text to `Handler.classification`.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import React, { FC, ReactElement, useState } from "react";
import { Box, Button, Paragraph, RadioButtonGroup, Keyboard } from "grommet";
import { LinkNext } from "grommet-icons";
import type { Screens } from "types";
import { Configuration } from "src/configuration";
import { BINDINGS } from "src/bindings";

/**
 * Show the question and options. Continue is enabled once an option is selected.
 *
 * With `useButtonInput`, `selectedElementIndex` is the highlighted element (0: options, 1: Continue). `SELECT` on the
 * options toggles `elementFocused`. While focused, the first `PREVIOUS` or `NEXT` selects the first option, and later
 * presses move the selection; otherwise they move the highlight.
 * @param {Screens.Classification} props `handler`, called with the selected option text
 * @return {ReactElement}
 */
const Classification: FC<Screens.Classification> = (props: Screens.Classification): ReactElement => {
  const [classification, setClassification] = useState("");
  const [continueDisabled, setContinueDisabled] = useState(true);

  const [selectedElementIndex, setSelectedElementIndex] = useState(0);
  const [elementFocused, setElementFocused] = useState(false);

  const [classificationIndex, setClassificationIndex] = useState(0);

  const partners = [
    "To earn as much money for themselves as possible",
    "To stop me from earning money",
    "To share the money between us evenly",
  ];

  /**
   * Handle the button box keys when `useButtonInput` is enabled
   * @param {React.KeyboardEvent<HTMLElement>} event the key press
   */
  const inputHandler = (event: React.KeyboardEvent<HTMLElement>) => {
    if (!Configuration.manipulations.useButtonInput) return;

    // Ignore auto-repeat from a held key
    if (event.repeat) return;
    event.preventDefault();

    if (event.key.toString() === BINDINGS.NEXT || event.key.toString() === BINDINGS.PREVIOUS) {
      if (elementFocused && selectedElementIndex === 0) {
        let updatedIndex = classificationIndex;
        if (classification === "") {
          updatedIndex = 0;
        } else if (event.key.toString() === BINDINGS.PREVIOUS) {
          updatedIndex = classificationIndex - 1 < 0 ? 0 : classificationIndex - 1;
        } else if (event.key.toString() === BINDINGS.NEXT) {
          updatedIndex = classificationIndex + 1 > partners.length - 1 ? classificationIndex : classificationIndex + 1;
        }

        setContinueDisabled(false);

        setClassification(partners[updatedIndex]);
        setClassificationIndex(updatedIndex);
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
      } else if (!continueDisabled) {
        props.handler(classification);
      }
    }
  };

  return (
    <Keyboard onKeyDown={inputHandler} target={"document"}>
      <Box
        flex
        height={{ max: "40vh" }}
        justify={"between"}
        align={"center"}
        gap={"small"}
        animation={["fadeIn"]}
        direction={"column"}
      >
        <Box margin={"xsmall"}>
          <Paragraph margin={"small"} size={"large"} fill>
            Overall, what do you think your partner was trying to do?
          </Paragraph>
        </Box>

        <Box
          margin={"xsmall"}
          border={{
            color:
              Configuration.manipulations.useButtonInput && selectedElementIndex === 0 && !elementFocused
                ? "selectedElement"
                : "transparent",
            size: "large",
          }}
          pad={selectedElementIndex === 0 ? "small" : "medium"}
          round
        >
          <RadioButtonGroup
            name="partner-classification"
            options={partners}
            value={classification}
            onChange={event => {
              setContinueDisabled(false);

              setClassification(event.target.value);
            }}
          />
        </Box>

        <Box
          margin={"xsmall"}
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
            a11yTitle="Continue"
            primary
            color="button"
            label="Continue"
            disabled={continueDisabled}
            icon={<LinkNext />}
            reverse
            onClick={() => {
              props.handler(classification);
            }}
          />
        </Box>
      </Box>
    </Keyboard>
  );
};

export default Classification;
