# Data

This folder contains data used by the task. It does not contain participant data.

## Trial files

The trial files are bundled into `index.js` at build time. Rows are selected by the `display` column; rows with any other value (such as `mid` and `mid2`) are ignored.

| File          | Used when            | `playerChoice` | `playerGuess` | `playerChoice2` |
| ------------- | -------------------- | -------------- | ------------- | --------------- |
| `default.csv` | `partner: "default"` | 36             | 54            | 36              |
| `test.csv`    | `partner: "test"`    | 24             | 24            | 24              |

| Column                                                             | Use                                                     |
| ------------------------------------------------------------------ | ------------------------------------------------------- |
| `display`                                                          | Stage of the trial                                      |
| `Option1_PPT`, `Option1_Partner`, `Option2_PPT`, `Option2_Partner` | Points for each player in each option                   |
| `Type1`, `Type2`                                                   | Option types (`Prosocial`, `Individual`, `Competitive`) |
| `ANSWER`                                                           | Recorded as `realAnswer` for stages one and three       |

Other columns are not read by the task.

The `playerGuess` rows set the number of stage-two trials. Their option values and answers are not used: each trial shows the partner model's output instead (see `src/classes/Compute.ts`).

## Packages

`packages/` is an R package repository built for WebR and R 4.4 with [rwasm](https://r-wasm.github.io/rwasm/articles/rwasm.html). It contains the packages the partner model needs and their dependencies. `packages/bin` is copied to `dist/packages/bin` at build time, and is used in the desktop app and the development server. On Gorilla, the packages are loaded from the r-wasm CDN.

## WebR runtime

The WebR runtime is not stored here. It is copied from the `webr` npm package into `dist/webr/` at build time (see `webpack.config.js`), so it matches the `webr` version in `package.json`. When updating `webr`, check that the packages above still install.
