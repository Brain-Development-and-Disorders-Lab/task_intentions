/**
 * @file `Option` component. Shows the points for the participant and the partner in one option of a `Trial`.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import React, { FC, ReactElement } from "react";
import { Grid, Heading } from "grommet";
import type { Components } from "types";

/**
 * Show the points for the participant and the partner in a 2x2 grid
 * @param {Components.Option} props `optionKey`, used as the element ID, `pointsParticipant`, and `pointsPartner`
 * @return {ReactElement}
 */
const Option: FC<Components.Option> = (props: Components.Option): ReactElement => {
  return (
    <Grid
      id={props.optionKey}
      rows={["1/2", "1/2"]}
      columns={["1/2", "1/2"]}
      fill
      pad="xsmall"
      align="center"
      areas={[
        { name: "participantHeader", start: [0, 0], end: [0, 0] },
        { name: "partnerHeader", start: [1, 0], end: [1, 0] },
        { name: "participantPoints", start: [0, 1], end: [0, 1] },
        { name: "partnerPoints", start: [1, 1], end: [1, 1] },
      ]}
    >
      <Heading level={2} size="auto" gridArea="participantHeader">
        &nbsp;&nbsp;Points for&nbsp;&nbsp;
        <br />
        you
      </Heading>

      <Heading level={2} size="auto" gridArea="partnerHeader">
        &nbsp;&nbsp;Points for&nbsp;&nbsp;
        <br />
        your partner
      </Heading>

      <Heading level={2} gridArea="participantPoints">
        <b>+{props.pointsParticipant}</b>
      </Heading>

      <Heading level={2} gridArea="partnerPoints">
        <b>+{props.pointsPartner}</b>
      </Heading>
    </Grid>
  );
};

export default Option;
