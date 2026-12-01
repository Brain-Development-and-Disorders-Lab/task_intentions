/**
 * @file Electron preload script. Exposes `window.electron` to the task, so it is defined only
 * when running in Electron.
 *
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
const { contextBridge, ipcRenderer } = require("electron");

// Settings passed by the main process in `additionalArguments`
const argument = process.argv.find(arg => arg.startsWith("--task-config="));

contextBridge.exposeInMainWorld("electron", {
  // Settings from `config.json`, checked by the main process
  config: JSON.parse(argument.slice("--task-config=".length)),
  // Save the settings for this experiment to the Downloads folder
  saveConfiguration: experimentID => ipcRenderer.send("save-configuration", experimentID),
});
