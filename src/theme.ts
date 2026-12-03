/**
 * @file Grommet theme extension applied to every screen by the `Wrapper` component.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */

export const Theme = {
  global: {
    colors: {
      brand: {
        dark: "#CBF3F0",
        light: "#2EC4B6",
      },
      // Background of the selected option after a correct or incorrect guess
      correct: "#00C781",
      incorrect: "#FF4040",
      avatarBackground: "#89C2D9",
      optionBackground: "#2A6F97",
      button: "#01497C",
      // Background of every screen and of the panels and dialogs shown on them. Matches
      // `$screen-background` in `src/scss/styles.scss`
      screen: "#E8E8E8",
      // Points icon
      pointsIconBackground: "#FFDB33",
      // World map shown behind the loading, waiting, summary and end screens. A grey a shade darker
      // than `screen`
      map: "#D4D4D4",
      border: {
        dark: "#444444",
        light: "#CCCCCC",
      },
      // Outline of the selected element when `useButtonInput` is enabled. Black, the only colour that
      // stands out against both `screen` and `optionBackground`
      selectedElement: "#000000",
    },
    focus: {
      border: {
        color: "#FFFFFF",
      },
    },
  },
  // Container of dialogs, such as the 'DASS' screen's unanswered questions dialog
  layer: {
    background: "screen",
  },
  rangeInput: {
    track: {
      color: "#118AB2",
    },
    thumb: {
      color: "#06D6A0",
    },
  },
  select: {
    icons: {
      color: "button",
    },
    options: {
      text: {
        size: "large",
      },
    },
  },
};
