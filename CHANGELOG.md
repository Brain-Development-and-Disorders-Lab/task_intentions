# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Offline desktop app for Windows (x64) and macOS (universal), built with Electron. Settings are read from `config.json` beside the app, and each run saves `<experimentID>_config.json` and `<experimentID>_data.csv` to the Downloads folder.
- Release workflow: pushing a version tag builds both apps and the Gorilla bundle and publishes them as a GitHub release.
- Test that `electron/config.default.json` matches the manipulations and features in `src/configuration.ts`.
- The desktop app checks the `partner` value in `config.json`, which must be `"default"` or `"test"`.
- `useAlternativeMatching` generates the stage-two partner with the alternative partner model. The original model is still the default. Differences from the original: each partner's agreement is compared with that partner, not the previous one; partners are simulated on the 54 stage-two trials, not the first 54 rows of the model data; agreement is the expected agreement from both players' choice probabilities; a single eligible partner is drawn correctly, and with none, the partner closest to the middle of the range is used; the partner's shown choices are redrawn until their agreement is in range; and the partner grid uses steps of 1 (528 partners).
- `partnerSimilarityLower` and `partnerSimilarityUpper` set the range of the stage-two partner's agreement with the participant for the alternative model (default 30-50%, within 20-80%). Without `useAlternativeMatching` they are ignored, with a console warning if they are not the defaults. With `useAlternativeMatching`, an invalid range shows the error screen before WebR starts. The desktop app checks the range at startup when `useAlternativeMatching` is `true`.
- `matching_model`, `agreement_lower` and `agreement_upper` columns record which model generated the stage-two partner and its agreement range in percent (`NaN` for the original model).
- Optional `bindings` section in the desktop app's `config.json` to change the button-box, MRI trigger and facilitator keys without rebuilding. Each key must be a single character, and no two may be the same.

### Changed

- The WebR runtime is copied from the `webr` npm package (0.4.4) at build time, replacing the copy of WebR 0.4.2 in `data/`.
- Feature flags are replaced by three features in `src/configuration.ts`: `enableFullscreen`, `enablePreviousExperimentPrompt` and `enableTutorialOverlay`.
- One webpack configuration replaces the separate common, development and production configurations. Gulp is removed.
- Build commands are `build:gorilla`, `build:macos` and `build:windows`.
- CI runs lint, type check, tests and build in one job.
- The `useOfflinePackages` manipulation is removed. WebR and the R packages are loaded from the build in the desktop app and the development server, and from the r-wasm CDN on Gorilla. An existing `useOfflinePackages` manipulation in Gorilla is ignored.
- Unused configuration (`cyberball.partnerMargin`, `cyberball.participantBottomMargin`, `statusDisplay`), types, and the `eslint-config-google` and `@types/jest-axe` dependencies are removed.
- The partner of each stage is set when matching starts, instead of by a flag set by the trials.
- `partner: "test"` uses the first 10 trials of each stage in `data/default.csv`, instead of 24 trials from `data/test.csv`, which is removed.
- WebR is set up when the page loads, and the partner model runs when stage one ends, so both usually finish before their loading screens. The setup screen has no minimum display time, and the stage-two matching screen is shown for the same random 11-16 s as the other matching screens. `setupDuration` and `operationDuration` are the time WebR took, as before.
- Documentation moved to the GitHub wiki; comments and the README rewritten.

### Fixed

- A failure while setting up WebR or running the partner model no longer leaves the loading screen running indefinitely. Each step reports a named error on the error screen, including R packages that did not install, model output that is not valid, and a step that does not finish within 3 minutes.
- In the desktop app, the data collected so far is saved to the Downloads folder as soon as an error occurs.

## [1.7.13] - 2026-03-31

### Added

- Social status: questionnaire (`enableSocialStatusQuestionnaire`), the participant's standing, a status bar shown during each stage (`enableStatusPhaseOne/Two/Three`) with the partner shown as high or low status (`isPartnerHighStatusPhaseOne/Two/Three`), a highlighted introduction to the status bar, and a status preview screen before stages that show it. Status values are drawn from uniform distributions, separately for Cyberball and each stage, and recorded in the data.
- Cyberball game before stage one (`enableCyberball`), with inclusion and exclusion modes (`cyberballIsInclusive`), partner IDs, and a status bar above partner A (`cyberballIsPartnerHighStatus`).
- Ending questionnaires (`enableEndingQuestionnaires`): Screentime, DASS-21 and Demographics, with adult and adolescent versions (`useAdultQuestionnaires`), and a mental health resources screen. DASS-21 lists unanswered questions before submitting.
- Waiting screens for the facilitator (`c`) and the MRI trigger (`5`) before each stage, when `useButtonInput` is on.
- WebR setup and partner generation durations recorded in the data (`setupDuration`, `operationDuration`), with minimum display times for both loading screens.
- Feature flags.

### Changed

- `useAlternateInput` renamed to `useButtonInput`.
- Instructions reorganised for Cyberball and the main game. Matching split into separate loading and loaded screens.
- `trial` renamed to `trial_number`, restoring the trial number column.
- WebR operations centralised in the `Compute` class, which blocks duplicate operations.
- Trial options no longer grow on hover when `useButtonInput` is on.
- Package management moved to pnpm.
- Types collected into one file, `types/index.d.ts`.

### Fixed

- Test responses were used in place of the participant's responses when computing the partner.
- `trial_number` sent to the partner model was mis-named.
- Wording errors in the instructions.
- Border placement on the avatar selection screen.

## [1.7.2] - 2025-05-23

### Added

- Button-box input for MRI (`useButtonInput`, then named `useAlternateInput`): keys `1` and `2` move the selection, `3` selects, and the selected element is outlined. A controls page is added to the instructions.
- MRI trigger (`5`) timestamps, recorded on the last row of the data.
- Backup of the data in local storage, with an option to download the data of an incomplete previous run.
- 10-point bonus added to each correct guess during `playerGuess` trials.

### Changed

- The partner model runs in the browser with WebR. The external server is no longer used.
- R packages are bundled with the task, so it can run offline (`useOfflinePackages`).

### Fixed

- When `useAlternateInput` is `true`, repeated presses of `3` on the first practice trial would advance the UI state faster than the underlying state, causing an error.

## [1.7.0] - 2023-11-20

> [!WARNING]
> Versions before v1.7.2 are deprecated. They depend on an external server for the partner model and must not be used for data collection. Use v1.7.2 or later.

Initial release: the three-stage task, with the partner model computed on an external server, which requires an internet connection.

[unreleased]: https://github.com/Brain-Development-and-Disorders-Lab/task_intentions/compare/v1.7.13...HEAD
[1.7.13]: https://github.com/Brain-Development-and-Disorders-Lab/task_intentions/compare/v1.7.2...v1.7.13
[1.7.2]: https://github.com/Brain-Development-and-Disorders-Lab/task_intentions/compare/v1.7.0...v1.7.2
[1.7.0]: https://github.com/Brain-Development-and-Disorders-Lab/task_intentions/releases/tag/v1.7.0
