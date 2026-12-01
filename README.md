# Intentions Game

## Getting Started

### Major Versions

> [!IMPORTANT]
> As of [v1.7.13](https://github.com/Brain-Development-and-Disorders-Lab/task_intentions/releases/tag/v1.7.13), Package management has been migrated to use [pnpm](https://pnpm.io/) in light of a recent increase in supply-chain attacks.

_All recent versions include features from earlier versions._

- [v1.7.13](https://github.com/Brain-Development-and-Disorders-Lab/task_intentions/releases/tag/v1.7.13) (latest): Includes all social status features, with additional questionnaires and paradigms that can be toggled. Contains small UI fixes to MRI-compatible versions and code quality improvements.
- [v1.7.2](https://github.com/Brain-Development-and-Disorders-Lab/task_intentions/releases/tag/v1.7.2): First version to include MRI-compatible features, supporting input from a 4-button controller with UI indicators, and a trigger waiting period. Adds offline support by performing all computations in-browser with `WebR`. Removes support for external server computations.
- [v1.7.0](https://github.com/Brain-Development-and-Disorders-Lab/task_intentions/releases/tag/v1.7.0): Initial release, basic 3-Phase experiment timeline, all computations handled by external server requiring persistent internet connectivity.

### Development

- `pnpm clean`: Remove all client build artefacts and logs.
- `pnpm start`: Start a Webpack HMR-compatible development server to preview the client locally on [localhost:8080](http://localhost:8080).
- `pnpm start:electron`: Build the client and open it in Electron (reads `config.json` in the repository root).
- `pnpm build:gorilla`: Build the client into `dist/`; upload `dist/index.js` to Gorilla.
- `pnpm build:macos` / `pnpm build:windows`: Build the client and package it as an Electron app zip for macOS (universal) or Windows (x64), placed in `release/`.
- `pnpm lint:check` / `pnpm lint:fix`: Check or fix formatting (Prettier) and style (ESLint).
- `pnpm test`: Run all client tests.

## Components

### Client

Before building or previewing the client, ensure that the Node.js version 22+ is installed on your system. Download Node.js [here](https://nodejs.org/en/) and install pnpm using this command `npm i -g pnpm`.

After installing pnpm, run `pnpm install` in the top-level repository directory to install all dependencies. Refer to [Development](#development) below for other commands to build and preview the client.

#### Experiment Manipulations

| Parameter                           | Type    | Description                                         | Notes                                                                                                                                               |
| ----------------------------------- | ------- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| **partner**                         | string  | Sets the partner type for testing purposes          | Defaults to `"default"` (the full set of trials); set to `"test"` for a shorter collection of trials                                                |
| **requireID**                       | boolean | Controls whether participant ID is required         |                                                                                                                                                     |
| **useButtonInput**                  | boolean | Enables button-based input scheme                   | Includes additional instructions, enables selection indicators for all screens                                                                      |
| **useOfflinePackages**              | boolean | Enables offline R package usage                     | Only use for local deployments                                                                                                                      |
| **enableSocialStatusQuestionnaire** | boolean | Controls display of the social status questionnaire | Shows a social status questionnaire at the start of the experiment                                                                                  |
| **enableEndingQuestionnaires**      | boolean | Controls post-experiment questionnaire display      | Shows a DASS and social media usage questionnaire at the conclusion of the experiment                                                               |
| **useAdultQuestionnaires**          | boolean | Enables adult-specific questionnaire content        | Requires `enableEndingQuestionnaires` to be `true`, uses the adult questions if `true`, else `false` to show the adolescent set                     |
| **enableStatusPhaseOne**            | boolean | Enables social status display in first phase        | Includes additional instructions and social status questionnaire prior to experiment starting, shows status display above partner in Phase One      |
| **enableStatusPhaseTwo**            | boolean | Enables social status display in second phase       | Includes additional instructions and social status questionnaire prior to experiment starting, shows status display above partner in Phase Two      |
| **enableStatusPhaseThree**          | boolean | Enables social status display in third phase        | Includes additional instructions and social status questionnaire prior to experiment starting, shows status display above partner in Phase Three    |
| **isPartnerHighStatusPhaseOne**     | boolean | Sets partner as high status in first phase          | Requires `enableStatusPhaseOne` to be `true`                                                                                                        |
| **isPartnerHighStatusPhaseTwo**     | boolean | Sets partner as high status in second phase         | Requires `enableStatusPhaseTwo` to be `true`                                                                                                        |
| **isPartnerHighStatusPhaseThree**   | boolean | Sets partner as high status in third phase          | Requires `enableStatusPhaseThree` to be `true`                                                                                                      |
| **enableCyberball**                 | boolean | Enables Cyberball exclusion/inclusion task          | Includes additional instructions and social status questionnaire prior to experiment starting                                                       |
| **cyberballIsInclusive**            | boolean | Controls whether Cyberball task is inclusive        | Cyberball operates in inclusion mode when `true`, otherwise operating in exclusion mode, changes to probabilities can be made in `configuration.ts` |
| **cyberballIsPartnerHighStatus**    | boolean | Sets partner as high status in Cyberball task       | Shows social status display above Partner A, partner has high status when `true`, otherwise low status when `false`                                 |

#### Deployment

Both contexts below use the same webpack build in `dist/`.

##### Online (Gorilla)

Run `pnpm build:gorilla`, then upload `dist/index.js` to Gorilla. The manipulations above are read from Gorilla by [Neurocog.js](https://github.com/Brain-Development-and-Disorders-Lab/Neurocog.js), so define them in Gorilla with the same names.

##### Offline (Electron, Windows and macOS)

Run `pnpm build:macos` and `pnpm build:windows` (both work from a Mac), then share the zip files from `release/`. The app includes the R packages in `data/packages` (prepared with [rwasm](https://r-wasm.github.io/rwasm/articles/rwasm.html)), so it runs without an internet connection.

**Setup:** unzip the app into a folder. The apps are not signed, so the first launch needs one extra step:

- **Windows:** open `Intentions Game.exe`. If Windows SmartScreen appears, click _More info_, then _Run anyway_.
- **macOS:** in Terminal, from the folder containing the app, run `xattr -dr com.apple.quarantine "Intentions Game.app"`, then open the app. Without this, macOS runs the app from a temporary location and it cannot find `config.json`.

**Configuration:** settings are read from `config.json` in the same folder as the app (beside `Intentions Game.exe` or `Intentions Game.app`). If it does not exist, it is created with the default settings on first launch. Edit it and restart the app to change the settings; the app does not need rebuilding. The file may contain any of the settings in [`electron/config.default.json`](electron/config.default.json): the manipulations above, plus the `enableFullscreen`, `enablePreviousExperimentPrompt`, and `enableTutorialOverlay` features. Unknown settings or values of the wrong type stop the app with an error message. For example:

```json
{
  "manipulations": { "partner": "default", "enableCyberball": true },
  "features": { "enablePreviousExperimentPrompt": true }
}
```

**Data:** each run saves two files to the Downloads folder:

- `<experimentID>_config.json`: the settings used, saved when the task starts.
- `<experimentID>_data.csv`: the task data, saved when the task finishes.

> [!NOTE]
> When adding a manipulation to `src/configuration.ts`, also add it to `electron/config.default.json`. A test checks that the two match.

##### Releases

Pushing a version tag builds both Electron apps and the Gorilla bundle in GitHub Actions (`.github/workflows/release.yml`) and publishes them as a GitHub release, with notes generated from the merged pull requests. Update `version` in `package.json` first, since the tag must match it:

```sh
git tag v1.7.14
git push origin v1.7.14
```

The release contains the macOS and Windows zip files and `index.js` for Gorilla.

## Additional Features

- Alternate input scheme for usage with MRI controllers. Keys `1` and `2` used to move UI selection cursor, `3` used to interact with UI element. Experiment collects `5` key input timestamps (in Unix epoch format) and stores at the end of the data file.
- Incrementally saving data to `localStorage` for each experiment. In the case of the game crashing or exiting the browser window, the next time the game is accessed, an alert will prompt the user that the previous experiment did not complete and allow them to download the data captured. This feature is disabled by default (for online testing scenarios using Gorilla). It is advisable to enable this feature when the faciliator is physically present to deliver the experiment.

## License

<!-- CC BY-NC-SA 4.0 License -->
<a rel="license" href="http://creativecommons.org/licenses/by-nc-sa/4.0/">
  <img alt="Creative Commons License" style="border-width:0" src="https://i.creativecommons.org/l/by-nc-sa/4.0/88x31.png" />
</a>
<br />
This work is licensed under a <a rel="license" href="http://creativecommons.org/licenses/by-nc-sa/4.0/">Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International License</a>.

## Issues and Feedback

Please contact **Henry Burgess** <[henry.burgess@wustl.edu](mailto:henry.burgess@wustl.edu)> for all code-related issues and feedback.
