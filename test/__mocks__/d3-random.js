/**
 * @file Mock of `d3-random` for Jest, returning predictable values.
 */

/**
 * Mock of `randomUniform`. Call n of the generator returns `min + (max - min) * ((n * 0.1) % 1)`.
 * @param {number} min lower bound
 * @param {number} max upper bound
 * @return {function(): number} the generator
 */
const mockRandomUniform = (min, max) => {
  let callCount = 0;
  return () => {
    callCount++;
    const seed = (callCount * 0.1) % 1;
    return min + (max - min) * seed;
  };
};

module.exports = {
  randomUniform: mockRandomUniform,
};
