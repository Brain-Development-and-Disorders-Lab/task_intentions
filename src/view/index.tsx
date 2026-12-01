/**
 * @file `View` class, which renders a screen into the jsPsych display element and unmounts it when the trial ends.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import React from "react";
import { createRoot, Root } from "react-dom/client";
import Wrapper from "src/view/components/Wrapper";
import type { Display, ScreenProps } from "types";

/**
 * Renders the screen for one trial using a React root on the given element
 */
class View {
  private root: Root;

  /**
   * @param {HTMLElement} target element to render into, provided by jsPsych
   */
  constructor(target: HTMLElement) {
    this.root = createRoot(target);
  }

  /**
   * Render a screen, and call `props.callback` after `props.duration` milliseconds if the duration is above 0
   * @param {Display} type the screen to render
   * @param {ScreenProps} props the screen props, timeout duration, and timeout callback
   */
  public display(type: Display, props: ScreenProps): void {
    this.root.render(<Wrapper display={type} props={props.props} />);

    if (props.duration > 0) {
      setTimeout(() => {
        props.callback();
      }, props.duration);
    }
  }

  /**
   * Unmount the rendered screen
   */
  public unmount(): void {
    this.root.unmount();
  }
}

export default View;
