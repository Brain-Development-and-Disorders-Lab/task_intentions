/**
 * @file `Slider` component. A horizontal range input with a label on each side, used by the `Agency` and `Inference`
 * screens.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import React, { FC, ReactElement, useEffect, useState } from "react";
import { Box, Heading, RangeInput } from "grommet";
import type { Components } from "types";

/**
 * Show a range input with labels. The shown value follows `props.value`, and dragging calls `onChange` and then
 * `setValue` with the new value.
 * @param {Components.Slider} props `min`, `max`, `value`, `setValue`, `leftLabel`, `rightLabel`, optional
 * `onChange`, and `isFocused`, which adds the selection outline used with `useButtonInput`
 * @return {ReactElement}
 */
const Slider: FC<Components.Slider> = (props: Components.Slider): ReactElement => {
  const [value, setValue] = useState(props.max / 2);

  // Follow changes to `props.value`, such as from the button box keys
  useEffect(() => {
    setValue(props.value);
  }, [props.value]);

  return (
    <Box align={"center"} direction={"row"} justify={"between"} gap={"medium"} width={"xlarge"}>
      <Heading level={3} size={"small"}>
        {props.leftLabel}
      </Heading>
      <Box
        width={"100%"}
        margin={"none"}
        pad={props.isFocused ? "xsmall" : "none"}
        border={props.isFocused && { color: "selectedElement", size: "large" }}
        round
      >
        <RangeInput
          aria-label={"Slider"}
          value={value}
          min={props.min}
          max={props.max}
          onChange={(event: any) => {
            const updatedValue = parseInt(event.target.value);
            if (typeof props.onChange !== "undefined") {
              props.onChange();
            }

            if (typeof props.setValue !== "undefined") {
              props.setValue(updatedValue);
            }

            setValue(updatedValue);
          }}
        />
      </Box>
      <Heading level={3} size={"small"}>
        {props.rightLabel}
      </Heading>
    </Box>
  );
};

export default Slider;
