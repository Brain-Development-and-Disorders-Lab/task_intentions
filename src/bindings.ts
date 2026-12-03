/**
 * @file Key bindings for button-box input (`useButtonInput`), the MRI trigger signal, and the
 * facilitator continue key. In Electron, they are replaced by the values in the `bindings`
 * section of `config.json`, so each must stay a single character.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */

export const BINDINGS = {
  // Select the previous element, or the previous instructions page
  PREVIOUS: "1",
  // Select the next element, or the next instructions page
  NEXT: "2",
  // Interact with the selected element
  SELECT: "3",
  // Trigger signal sent by the MRI scanner
  SIGNAL: "5",
  // Facilitator key to leave the "facilitator" waiting screen
  CONTINUE: "c",
};
