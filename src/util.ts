/**
 * @file Helper functions: points totals, rendering React to HTML, the local storage backup of the
 * task data, generating partner IDs and status values, getting the partner status of a stage, the
 * input of the partner model and the matching display time, and ending the experiment on an error.
 *
 * The backup is a list of runs stored under the `Configuration.studyName` key. Each run holds its
 * experiment ID, start time, completed flag, and the data of each trial.
 *
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import { ReactElement } from "react";
import { renderToString } from "react-dom/server";
import type { BackupStorage, Dataframe, Display, ModelInput, Stage } from "types";
import FileSaver from "file-saver";
import consola from "consola";
import { randomUniform } from "d3-random";
import { Configuration } from "src/configuration";

// jsPsych is a global, loaded by `neurocog`
declare const jsPsych: any;

/**
 * Sum the points from all completed trials of one type. For 'playerGuess' trials, the points come
 * from the partner's choice, and the participant also gets 10 points per correct guess.
 * @param {Display} display the trial type
 * @param {string} column the data column to sum. For 'playerGuess' trials, only whether it starts
 * with "player" (participant points) or not (partner points) is used.
 * @return {number} the total points
 */
export const calculatePoints = (display: Display, column: string): number => {
  let pointText = "--- Points ---\n";
  pointText += `Display: ${display}\n`;
  pointText += `Column: ${column}\n`;

  let points = 0;
  if (display === "playerGuess") {
    // With the partner's choices from the model, the 'Trial' screen records the participant's points
    // in the `partnerPoints_*` columns and the partner's in the `playerPoints_*` columns.
    // `realAnswer` is the partner's choice.
    const dataCollection = jsPsych.data
      .get()
      .filter({
        display: display,
      })
      .values();

    for (const row of dataCollection) {
      const realAnswer = row.realAnswer;
      if (column.startsWith("player")) {
        if (realAnswer === "Option 1") {
          points += row.partnerPoints_option1;
        } else {
          points += row.partnerPoints_option2;
        }
      } else {
        if (realAnswer === "Option 1") {
          points += row.playerPoints_option1;
        } else {
          points += row.playerPoints_option2;
        }
      }
    }

    // 10 bonus points for each correct guess, for the participant only
    if (column.startsWith("player")) {
      pointText += `Calculations: \n`;
      pointText += `\tPre-bonus: ${points}\n`;
      const correct = jsPsych.data
        .get()
        .filter({
          display: display,
          correctGuess: 1,
        })
        .count();
      points += correct * 10;
      pointText += `\tCorrect: ${correct} * 10\n`;
      pointText += `\tPost-bonus: ${points}\n`;
    }
  } else {
    points = jsPsych.data
      .get()
      .filter({
        display: display,
      })
      .select(column)
      .sum();
  }
  pointText += `Total points: ${points}\n`;
  consola.debug(pointText);

  return points;
};

/**
 * Get the participant's stage one choices in the format of the partner model's input
 * @return {ModelInput[]} one entry per completed 'playerChoice' trial
 */
export const getModelInput = (): ModelInput[] =>
  jsPsych.data
    .get()
    .filter({ display: "playerChoice" })
    .values()
    .map((row: Dataframe) => ({
      ID: "NA",
      Trial: row.trial_number,
      ppt1: row.playerPoints_option1,
      par1: row.partnerPoints_option1,
      ppt2: row.playerPoints_option2,
      par2: row.partnerPoints_option2,
      Ac: row.selectedOption_player,
      Phase: 1,
    }));

/**
 * Get a random display time for a 'Loading' screen matching the participant with a partner
 * @return {number} 11-16 s, in ms
 */
export const getMatchingDuration = (): number => 10000 + (1 + Math.random() * 5) * 1000;

// Set once the data has been saved after an error, and once the error screen is shown
let isDataSavedOnError = false;
let isErrorShown = false;

/**
 * In Electron, save the data collected so far to the Downloads folder as `<experimentID>_data.csv`,
 * at most once. Otherwise the data is saved only when the experiment finishes. Does nothing on
 * Gorilla, which receives each trial when it finishes.
 */
export const saveDataOnError = (): void => {
  if (!window.electron || isDataSavedOnError) return;
  isDataSavedOnError = true;
  jsPsych.data.get().localSave("csv", `${window.Experiment.getState().get("experimentID")}_data.csv`);
};

/**
 * Stop the experiment with an error: save the data (Electron), then show the `neurocog` error
 * screen. Only the first error is shown.
 * @param {unknown} error the error
 */
export const endWithError = (error: unknown): void => {
  if (isErrorShown) return;
  isErrorShown = true;
  const reason = error instanceof Error ? error : new Error(String(error));
  consola.error(reason);
  saveDataOnError();
  window.Experiment.invokeError(reason);
};

/**
 * Render a React element to HTML, for jsPsych plugins that take HTML strings
 * @param {ReactElement} element the element to render
 * @return {string} the HTML
 */
export const react2html = (element: ReactElement): string => {
  // Hide the `useLayoutEffect` warnings React logs when rendering to a string
  const originalError = console.error;
  console.error = (...args: any[]) => {
    if (/useLayoutEffect/.test(args[0])) return;
    originalError.call(console, ...args);
  };

  const html = renderToString(element);
  console.error = originalError;

  return html;
};

/**
 * Read the backup of every run from local storage
 * @return {BackupStorage[]} the runs, oldest first, or an empty list if there is no backup
 */
export const getLocalStorage = (): BackupStorage[] => {
  const data = localStorage.getItem(Configuration.studyName);
  if (!data) {
    consola.warn("No data has been stored for this experiment");
    return [];
  }
  return JSON.parse(data);
};

/**
 * Add a new run to the backup. If the previous run did not complete and
 * `enablePreviousExperimentPrompt` is enabled, first offer to download its data as JSON.
 * @param {string} id the experiment ID of the new run
 */
export const initializeLocalStorage = (id: string): void => {
  const stored: BackupStorage[] = getLocalStorage();
  if (stored.length > 0) {
    consola.info("Existing experiments:", stored);
    if (stored.length > 0 && !stored[stored.length - 1].completed) {
      consola.warn("Previous experiment was not completed");

      if (Configuration.features.enablePreviousExperimentPrompt) {
        const confirm = window.confirm(
          "The previous experiment was not completed. Click OK to download the data from the previous experiment, or click Cancel to discard the data and continue."
        );
        if (confirm) {
          const data = stored[stored.length - 1];
          FileSaver.saveAs(
            new Blob([JSON.stringify(data, null, "  ")], {
              type: "application/json",
            }),
            `${data.experimentID}_data.json`
          );
        } else {
          consola.warn("Discarding previous experiment data");
        }
      }
    }
  }

  const experiment: BackupStorage = {
    experimentID: id,
    timestamp: Date.now(),
    completed: false,
    data: [],
  };
  stored.push(experiment);
  localStorage.setItem(Configuration.studyName, JSON.stringify(stored));
  consola.info(`Backup initialized for experiment ID: ${experiment.experimentID}`);
};

/**
 * Add the data of one trial to a run in the backup
 * @param {string} id the experiment ID of the run
 * @param {any} data the data of the trial
 */
export const saveToLocalStorage = (id: string, data: any): void => {
  const stored = getLocalStorage();
  if (stored.length === 0) {
    consola.error(`No backup storage found for experiment: ${id}`);
    return;
  }

  for (const experiment of stored) {
    if (experiment.experimentID === id) {
      experiment.data.push(data);
      localStorage.setItem(Configuration.studyName, JSON.stringify(stored));
      consola.success(`Data saved to local storage for experiment ID: ${id}`);
      return;
    }
  }
  consola.error(`Unable to save data to backup storage for experiment ID: ${id}`);
};

/**
 * Set the completed flag of a run in the backup
 * @param {string} id the experiment ID of the run
 * @param {boolean} state the value of the flag
 */
export const setCompleted = (id: string, state: boolean): void => {
  const stored = getLocalStorage();
  if (stored.length === 0) {
    consola.error(`No backup storage found for experiment: ${id}`);
    return;
  }

  for (const experiment of stored) {
    if (experiment.experimentID === id) {
      experiment.completed = state;
      localStorage.setItem(Configuration.studyName, JSON.stringify(stored));
      consola.success(`Completed flag set for experiment ID: ${id}, ${state}`);
      return;
    }
  }
  consola.error(`Unable to set completed flag for experiment ID: ${id}`);
};

/**
 * Generate a random ID for a Cyberball partner, shown on screen and used to generate its avatar
 * @return {string} 8 random characters from A-Z and 0-9
 */
export const generatePartnerID = (): string => {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  return Array.from({ length: 8 }, () => chars.charAt(Math.floor(Math.random() * chars.length))).join("");
};

/**
 * Get the status shown for the partner of a stage, or for Cyberball Partner A. The high or low
 * status from `generateStatuses` is used, as set by the `isPartnerHighStatusPhase*` and
 * `cyberballIsPartnerHighStatus` manipulations.
 * @param {Stage | "cyberball"} stage the stage, or "cyberball"
 * @return {number} the partner's status, 0-100
 */
export const getPartnerStatus = (stage: Stage | "cyberball"): number => {
  const { manipulations } = Configuration;
  const [partner, isHigh]: [string, boolean] = {
    cyberball: ["Cyberball", manipulations.cyberballIsPartnerHighStatus],
    phaseOne: ["One", manipulations.isPartnerHighStatusPhaseOne],
    phaseTwo: ["Two", manipulations.isPartnerHighStatusPhaseTwo],
    phaseThree: ["Three", manipulations.isPartnerHighStatusPhaseThree],
  }[stage] as [string, boolean];
  return window.Experiment.getState().get(`partner${partner}${isHigh ? "High" : "Low"}Status`);
};

/**
 * Generate the status of the participant and of the low and high status versions of each partner,
 * each drawn from a uniform distribution and rounded to one decimal place. The participant's status
 * is 40-60, low statuses are 10-25, and high statuses are 75-90, on a 0-100 scale.
 * @return {object} the participant status, and the low and high status of the Cyberball partner and
 * the partners of stages one, two and three
 */
export const generateStatuses = (): {
  participantDefaultStatus: number;
  partnerCyberballLowStatus: number;
  partnerCyberballHighStatus: number;
  partnerOneLowStatus: number;
  partnerOneHighStatus: number;
  partnerTwoLowStatus: number;
  partnerTwoHighStatus: number;
  partnerThreeLowStatus: number;
  partnerThreeHighStatus: number;
} => {
  const participantRandom = randomUniform(40, 60);
  const partnerLowRandom = randomUniform(10, 25);
  const partnerHighRandom = randomUniform(75, 90);

  const participantDefaultStatus = Math.round(participantRandom() * 10) / 10;

  const partnerCyberballLowStatus = Math.round(partnerLowRandom() * 10) / 10;
  const partnerCyberballHighStatus = Math.round(partnerHighRandom() * 10) / 10;

  const partnerOneLowStatus = Math.round(partnerLowRandom() * 10) / 10;
  const partnerOneHighStatus = Math.round(partnerHighRandom() * 10) / 10;

  const partnerTwoLowStatus = Math.round(partnerLowRandom() * 10) / 10;
  const partnerTwoHighStatus = Math.round(partnerHighRandom() * 10) / 10;

  const partnerThreeLowStatus = Math.round(partnerLowRandom() * 10) / 10;
  const partnerThreeHighStatus = Math.round(partnerHighRandom() * 10) / 10;

  consola.info(
    `Generated statuses:\nParticipant: ${participantDefaultStatus}%\nPartner Cyberball Low: ${partnerCyberballLowStatus}%, Partner Cyberball High: ${partnerCyberballHighStatus}%\nPartner One Low: ${partnerOneLowStatus}%, Partner One High: ${partnerOneHighStatus}%\nPartner Two Low: ${partnerTwoLowStatus}%, Partner Two High: ${partnerTwoHighStatus}%\nPartner Three Low: ${partnerThreeLowStatus}%, Partner Three High: ${partnerThreeHighStatus}%`
  );

  return {
    participantDefaultStatus,
    partnerCyberballLowStatus,
    partnerCyberballHighStatus,
    partnerOneLowStatus,
    partnerOneHighStatus,
    partnerTwoLowStatus,
    partnerTwoHighStatus,
    partnerThreeLowStatus,
    partnerThreeHighStatus,
  };
};
