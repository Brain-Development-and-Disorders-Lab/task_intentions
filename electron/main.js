/**
 * @file Electron main process. Opens the `dist/` build in a window, passes it the settings from
 * `config.json`, and saves the task data to the Downloads folder.
 *
 * `config.json` is located beside the `.exe` on Windows, beside the `.app` on macOS, and in the
 * repository root during development. If missing, it is created from `config.default.json`.
 * It may contain any subset of the settings in `config.default.json`, and any other setting is
 * an error.
 *
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
const { app, BrowserWindow, dialog, ipcMain, net, protocol, session } = require("electron");
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");

const DIST_PATH = path.join(__dirname, "..", "dist");
const DEFAULTS = JSON.parse(fs.readFileSync(path.join(__dirname, "config.default.json"), "utf8"));

/**
 * Get the location of `config.json`
 * @return {string} the path of `config.json`
 */
const getConfigPath = () => {
  if (!app.isPackaged) return path.join(__dirname, "..", "config.json");
  const exe = app.getPath("exe");
  // On macOS the executable is at `<folder>/Intentions Game.app/Contents/MacOS/Intentions Game`
  const folder = process.platform === "darwin" ? path.resolve(exe, "../../../..") : path.dirname(exe);
  return path.join(folder, "config.json");
};

/**
 * Read `config.json`, creating it from the defaults if missing, and check each setting against
 * the defaults. Throws an error for an unknown section or setting, or a value of the wrong type.
 * @param {string} configPath location of `config.json`
 * @return {{ manipulations: object, features: object }} the defaults, overridden by `config.json`
 */
const loadConfig = configPath => {
  if (!fs.existsSync(configPath)) {
    fs.writeFileSync(configPath, JSON.stringify(DEFAULTS, null, 2) + "\n");
  }
  const file = JSON.parse(fs.readFileSync(configPath, "utf8"));

  for (const section of Object.keys(file)) {
    if (!(section in DEFAULTS)) throw new Error(`Unknown section "${section}"`);
    for (const [key, value] of Object.entries(file[section])) {
      const expected = typeof DEFAULTS[section][key];
      if (expected === "undefined") throw new Error(`Unknown setting "${section}.${key}"`);
      if (typeof value !== expected) throw new Error(`"${section}.${key}" must be a ${expected}`);
    }
  }

  return {
    manipulations: { ...DEFAULTS.manipulations, ...file.manipulations },
    features: { ...DEFAULTS.features, ...file.features },
  };
};

// Serve `dist/` from `app://`, since `file://` blocks the WebR worker
protocol.registerSchemesAsPrivileged([
  { scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

app.whenReady().then(() => {
  // macOS runs a downloaded, unsigned app from a read-only temporary copy ("App Translocation"),
  // where `config.json` cannot be found
  if (process.platform === "darwin" && app.getPath("exe").includes("/AppTranslocation/")) {
    dialog.showErrorBox(
      "Intentions Game",
      "macOS is running this app from a temporary location, so config.json cannot be found.\n\n" +
        "Quit, then run this command in Terminal from the folder containing the app:\n\n" +
        'xattr -dr com.apple.quarantine "Intentions Game.app"'
    );
    app.exit(1);
    return;
  }

  const configPath = getConfigPath();
  let config;
  try {
    config = loadConfig(configPath);
  } catch (error) {
    dialog.showErrorBox("Intentions Game: configuration error", `${configPath}\n\n${error.message}`);
    app.exit(1);
    return;
  }

  protocol.handle("app", request => {
    const filePath = path.join(DIST_PATH, decodeURIComponent(new URL(request.url).pathname));
    return net.fetch(pathToFileURL(filePath).toString());
  });

  // Save the settings used for this experiment alongside its data
  let experimentID = null;
  ipcMain.on("save-configuration", (_event, id) => {
    experimentID = id;
    const contents = {
      experimentID,
      appVersion: app.getVersion(),
      configPath,
      savedAt: new Date().toISOString(),
      ...config,
    };
    fs.writeFileSync(
      path.join(app.getPath("downloads"), `${experimentID}_config.json`),
      JSON.stringify(contents, null, 2)
    );
  });

  // Save downloaded files to the Downloads folder without a save dialog. The task data CSV, saved
  // by `neurocog` when the experiment finishes, is renamed after the experiment.
  session.defaultSession.on("will-download", (_event, item) => {
    const isTaskData = experimentID && item.getFilename().endsWith(".csv");
    const filename = isTaskData ? `${experimentID}_data.csv` : item.getFilename();
    item.setSavePath(path.join(app.getPath("downloads"), filename));
  });

  const window = new BrowserWindow({
    width: 1280,
    height: 800,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      // Passes the settings to the preload script as a command-line argument
      additionalArguments: [`--task-config=${JSON.stringify(config)}`],
    },
  });
  window.maximize();
  window.loadURL("app://task/index.html");
});

app.on("window-all-closed", () => app.quit());
