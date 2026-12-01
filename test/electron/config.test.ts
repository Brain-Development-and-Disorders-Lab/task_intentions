/**
 * @file Tests that `electron/config.default.json` matches `src/configuration.ts`. The defaults
 * file defines which settings `config.json` may contain.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import fs from "fs";
import path from "path";
import { Configuration } from "src/configuration";

const defaults = JSON.parse(fs.readFileSync(path.join(__dirname, "../../electron/config.default.json"), "utf8"));

/**
 * Map each setting name to the type of its value
 * @param {Record<string, unknown>} settings collection of settings
 * @return {Record<string, string>}
 */
const typesOf = (settings: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(settings).map(([key, value]) => [key, typeof value]));

describe("Electron config.default.json", () => {
  it("contains only the 'manipulations' and 'features' sections", () => {
    expect(Object.keys(defaults).sort()).toEqual(["features", "manipulations"]);
  });

  it("lists every manipulation, with the same types", () => {
    expect(typesOf(defaults.manipulations)).toEqual(typesOf(Configuration.manipulations));
  });

  it("lists only features that exist, with the same types", () => {
    const featureTypes = typesOf(Configuration.features);
    const expected = Object.fromEntries(Object.keys(defaults.features).map(key => [key, featureTypes[key]]));
    expect(typesOf(defaults.features)).toEqual(expected);
  });
});
