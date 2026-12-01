/**
 * @file `Wrapper` component. Applies the theme and styles, and renders the screen for the trial's `display` value.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import React, { FC, ReactElement, useEffect, useState } from "react";
import { Grommet, ThemeContext } from "grommet";
import type { Components, Screens } from "types";
import "src/scss/styles.scss";
import { Theme } from "src/theme";
import Agency from "src/view/screens/Questionnaires/Agency";
import Trial from "src/view/screens/Trial";
import Inference from "src/view/screens/Questionnaires/Inference";
import Classification from "src/view/screens/Questionnaires/Classification";
import SelectAvatar from "src/view/screens/SelectAvatar";
import Status from "src/view/screens/Questionnaires/Status";
import DASS from "src/view/screens/Questionnaires/DASS";
import Screentime from "src/view/screens/Questionnaires/Screentime";
import Demographics from "src/view/screens/Questionnaires/Demographics";
import Loading from "src/view/screens/Loading";
import Loaded from "src/view/screens/Loaded";
import StatusPreview from "src/view/screens/StatusPreview";
import Waiting from "src/view/screens/Waiting";
import End from "src/view/screens/End";
import Resources from "src/view/screens/Resources";
import Summary from "src/view/screens/Summary";
import Cyberball from "src/view/screens/Cyberball";

/**
 * Render the screen for `display` inside a themed Grommet container
 * @param {Components.Wrapper} props `display`, the screen to render, and `props`, passed to that screen
 * @return {ReactElement}
 */
const Wrapper: FC<Components.Wrapper> = (props: Components.Wrapper): ReactElement => {
  const [display, setDisplay] = useState(props.display);

  useEffect(() => {
    if (display !== props.display) {
      setDisplay(props.display);
    }
  }, [props.display, display]);

  return (
    <Grommet
      full="min"
      style={{
        minHeight: "70vh",
        minWidth: "70vw",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      <ThemeContext.Extend value={Theme}>
        {/* Trials, including practice */}
        {display === "playerChoice" && <Trial {...(props.props as Screens.Trial)} />}
        {display === "playerChoicePractice" && <Trial {...(props.props as Screens.Trial)} />}
        {display === "playerGuess" && <Trial {...(props.props as Screens.Trial)} />}
        {display === "playerGuessPractice" && <Trial {...(props.props as Screens.Trial)} />}
        {display === "playerChoice2" && <Trial {...(props.props as Screens.Trial)} />}

        {display === "inference" && <Inference {...(props.props as Screens.Inference)} />}

        {display === "agency" && <Agency {...(props.props as Screens.Agency)} />}

        {display === "status" && <Status {...(props.props as Screens.Status)} />}

        {display === "dass" && <DASS {...(props.props as Screens.DASS)} />}

        {display === "screentime" && <Screentime {...(props.props as Screens.Screentime)} />}

        {display === "demographics" && <Demographics {...(props.props as Screens.Demographics)} />}

        {display === "classification" && <Classification {...(props.props as Screens.Classification)} />}

        {display === "selection" && <SelectAvatar {...(props.props as Screens.SelectAvatar)} />}

        {display === "loaded" && <Loaded {...(props.props as Screens.Loaded)} />}

        {display === "statusPreview" && <StatusPreview {...(props.props as Screens.StatusPreview)} />}

        {display === "loading" && <Loading {...(props.props as Screens.Loading)} />}

        {display === "summary" && <Summary {...(props.props as Screens.Summary)} />}

        {display === "waiting" && <Waiting {...(props.props as Screens.Waiting)} />}

        {display === "cyberball" && <Cyberball {...(props.props as Screens.Cyberball)} />}

        {display === "resources" && <Resources {...(props.props as Screens.Resources)} />}

        {display === "end" && <End />}
      </ThemeContext.Extend>
    </Grommet>
  );
};

export default Wrapper;
