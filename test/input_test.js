/**
 * @file Manual test of `useButtonInput`: sends random button presses to the task. Paste into the
 * browser developer tools console and run `fuzzing();`. Instructions screens still need manual
 * input to proceed.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */

/**
 * Send a `BINDINGS.PREVIOUS` key press
 */
const inputPrevious = () => {
  // Assumes `BINDINGS.PREVIOUS` is "1"
  document.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: 1,
      keyCode: 49,
      code: "Digit1",
      which: 49,
    })
  );
};

/**
 * Send a `BINDINGS.NEXT` key press
 */
const inputNext = () => {
  // Assumes `BINDINGS.NEXT` is "2"
  document.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: 2,
      keyCode: 50,
      code: "Digit2",
      which: 50,
    })
  );
};

/**
 * Send a `BINDINGS.SELECT` key press
 */
const inputSubmit = () => {
  // Assumes `BINDINGS.SELECT` is "3"
  document.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: 3,
      keyCode: 51,
      code: "Digit3",
      which: 51,
    })
  );
};

/**
 * Send a random `PREVIOUS`, `NEXT` or `SELECT` key press every 100 ms, until the page is reloaded
 */
const fuzzing = () => {
  window.setInterval(() => {
    const key = Math.floor(Math.random() * 3);
    if (key === 0) {
      inputSubmit();
    } else if (key === 1) {
      inputPrevious();
    } else if (key === 2) {
      inputNext();
    }
  }, 100);
};
