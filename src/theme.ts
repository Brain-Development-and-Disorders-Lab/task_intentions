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
      // Points icon
      pointsIconBackground: "#FFDB33",
      // World map shown behind the loading and waiting screens
      map: "#E7F2F7",
      border: {
        dark: "#444444",
        light: "#CCCCCC",
      },
      // Outline of the selected element when `useButtonInput` is enabled
      selectedElement: "lightgray",
    },
    focus: {
      border: {
        color: "#FFFFFF",
      },
    },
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
