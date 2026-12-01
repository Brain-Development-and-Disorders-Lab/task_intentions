/**
 * @file Jest test environment: jsdom with the `TextEncoder`, `TextDecoder`, `Response` and `Request`
 * globals from Node, which jsdom does not provide.
 */
const Environment = require("jest-environment-jsdom").default;
module.exports = class CustomTestEnvironment extends Environment {
  /**
   * Set up the jsdom environment and add the globals
   * @return {Promise<void>}
   */
  async setup() {
    await super.setup();
    this.global.TextEncoder = TextEncoder;
    this.global.TextDecoder = TextDecoder;
    this.global.Response = Response;
    this.global.Request = Request;
  }
};
