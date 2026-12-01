/**
 * @file `TestWrapper` component, which applies the Grommet theme of the `Wrapper` component to
 * the rendered children.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */

import React, { FC } from "react";
import { Grommet, ThemeContext } from "grommet";
import { Theme } from "src/theme";

/**
 * Render the children with the task theme
 * @param {object} props component props
 * @param {React.ReactNode} props.children the elements to render
 * @return {ReactElement} the themed children
 */
const TestWrapper: FC<any> = ({ children }) => {
  return (
    <Grommet>
      <ThemeContext.Extend value={Theme}>{children}</ThemeContext.Extend>
    </Grommet>
  );
};

export default TestWrapper;
