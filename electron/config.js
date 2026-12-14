/**
 * @file Reads and checks `config.json` for the Electron main process. Kept apart from `main.js` so
 * it can be tested without Electron.
 *
 * `config.json` may contain any subset of the settings in `config.default.json`. An unknown
 * section or setting, a value of the wrong type, or a value not listed in `ALLOWED_VALUES` is an
 * error. Each key binding must be a single character, and no two bindings may share a key. With
 * `useAlternativeMatching`, the partner similarity range must lie within `AGREEMENT_LIMITS`, as in
 * `resolveAgreementWindow` in `src/classes/Compute.ts`. Without it, the range is not checked, as it
 * is not used, and the task only warns about it in the console if it differs from the defaults.
 *
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
const fs = require("fs");
const path = require("path");

const DEFAULTS = JSON.parse(fs.readFileSync(path.join(__dirname, "config.default.json"), "utf8"));

// Limits, in percent, of the partner similarity range (`AGREEMENT_LIMITS` in `src/classes/Compute.ts`)
const AGREEMENT_LIMITS = { lower: 20, upper: 80 };

// Settings that accept only some values
const ALLOWED_VALUES = {
  manipulations: {
    partner: ["default", "test"],
  },
};

/**
 * Read `config.json`, creating it from the defaults if missing, and check each setting
 * @param {string} configPath location of `config.json`
 * @throws {Error} if a setting is invalid, as described in the file comment
 * @return {{ manipulations: object, features: object, bindings: object }} the defaults, overridden by `config.json`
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
      // Each binding is compared with `event.key`, so it must be one character, such as "5" or "t"
      if (section === "bindings" && [...value].length !== 1) {
        throw new Error(`"${section}.${key}" must be a single character`);
      }
    }
  }

  const bindings = { ...DEFAULTS.bindings, ...file.bindings };

  // A key bound to two actions would do both, e.g. a scanner pulse also moving the selection
  const keys = Object.values(bindings);
  const duplicate = keys.find((key, index) => keys.indexOf(key) !== index);
  if (duplicate !== undefined) {
    const names = Object.keys(bindings).filter(name => bindings[name] === duplicate);
    throw new Error(`"bindings.${names.join('" and "bindings.')}" are both ${JSON.stringify(duplicate)}`);
  }

  const manipulations = { ...DEFAULTS.manipulations, ...file.manipulations };

  // Check the range when it is used, so the app does not start with a range the model rejects
  if (manipulations.useAlternativeMatching) {
    const { partnerSimilarityLower: lower, partnerSimilarityUpper: upper } = manipulations;
    if (!Number.isFinite(lower) || !Number.isFinite(upper) || lower >= upper) {
      throw new Error(
        `"manipulations.partnerSimilarityLower" (${lower}) must be below "manipulations.partnerSimilarityUpper" (${upper})`
      );
    }
    if (lower < AGREEMENT_LIMITS.lower || upper > AGREEMENT_LIMITS.upper) {
      throw new Error(
        `"manipulations.partnerSimilarityLower" and "manipulations.partnerSimilarityUpper" (${lower}-${upper}) ` +
          `must be within ${AGREEMENT_LIMITS.lower}-${AGREEMENT_LIMITS.upper}`
      );
    }
  }

  return {
    manipulations,
    features: { ...DEFAULTS.features, ...file.features },
    bindings,
  };
};

module.exports = { AGREEMENT_LIMITS, DEFAULTS, loadConfig };
