/**
 * @file Jest configuration, used by `pnpm test`.
 * @type {import('ts-jest').JestConfigWithTsJest}
 */
module.exports = {
  moduleNameMapper: {
    // Stylesheets are replaced with an empty module, and `d3-random` with a deterministic mock
    "\\.(css|scss)$": "<rootDir>/test/__mocks__/styles.js",
    "^src(.*)$": "<rootDir>/src$1",
    "^test(.*)$": "<rootDir>/test$1",
    webr: require.resolve("webr"),
    "^d3-random$": "<rootDir>/test/__mocks__/d3-random.js",
  },
  transform: {
    "^.+\\.tsx?$": ["ts-jest", {}],
  },
  testEnvironment: "./jest.environment.js",
  setupFiles: ["jest-canvas-mock"],
  // Transform `webr`, which would otherwise be skipped with the rest of `node_modules`
  transformIgnorePatterns: ["/node_modules/(?!(webr))/"],
};
