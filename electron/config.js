/**
 * @file Reads and checks `config.json` for the Electron main process. Kept apart from `main.js` so
 * it can be tested without Electron.
 *
 * `config.json` may contain any subset of the settings in `config.default.json`. An unknown
 * section or setting, a value of the wrong type, or a value not listed in `ALLOWED_VALUES` is an
 * error.
 *
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
const fs = require("fs");
const path = require("path");

const DEFAULTS = JSON.parse(fs.readFileSync(path.join(__dirname, "config.default.json"), "utf8"));

// Settings that accept only some values
const ALLOWED_VALUES = {
  manipulations: {
    partner: ["default", "test"],
  },
};

/**
 * Read `config.json`, creating it from the defaults if missing, and check each setting
 * @param {string} configPath location of `config.json`
 * @return {{ manipulations: object, features: object }} the defaults, overridden by `config.json`
 */
const loadConfig = configPath => {
  if (!fs.existsSync(configPath)) {
    fs.writeFileSync(configPath, JSON.stringify(DEFAULTS, null, 2) + "\n");
  }
  const file = JSON.parse(fs.readFileSync(configPath, "utf8"));

  for (const [section, settings] of Object.entries(file)) {
    if (!(section in DEFAULTS)) throw new Error(`Unknown section "${section}"`);
    if (typeof settings !== "object" || settings === null || Array.isArray(settings)) {
      throw new Error(`"${section}" must be an object`);
    }
    for (const [key, value] of Object.entries(settings)) {
      const expected = typeof DEFAULTS[section][key];
      if (expected === "undefined") throw new Error(`Unknown setting "${section}.${key}"`);
      if (typeof value !== expected) throw new Error(`"${section}.${key}" must be a ${expected}`);
      const allowed = ALLOWED_VALUES[section]?.[key];
      if (allowed && !allowed.includes(value)) {
        throw new Error(`"${section}.${key}" must be one of: ${allowed.map(v => JSON.stringify(v)).join(", ")}`);
      }
    }
  }

  return {
    manipulations: { ...DEFAULTS.manipulations, ...file.manipulations },
    features: { ...DEFAULTS.features, ...file.features },
  };
};

module.exports = { DEFAULTS, loadConfig };
