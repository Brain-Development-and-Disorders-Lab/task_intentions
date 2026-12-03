/**
 * @file `End` screen, the last screen of the task. Shows a closing message, and is ended by the timeout set in
 * `ScreenPropFactory`.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import React, { FC, ReactElement } from "react";
import { Box, Heading, Layer, Paragraph, WorldMap } from "grommet";

/**
 * Show the closing message. The redirect notice is not shown in Electron, which does not redirect.
 * @return {ReactElement}
 */
const End: FC = (): ReactElement => {
  return (
    <>
      <WorldMap color="map" fill="horizontal" />
      <Layer plain full>
        <Box justify="center" align="center" gap="small" fill>
          <Heading level="1" fill>
            Game finished!
          </Heading>
          <Paragraph margin="small" size="large" fill>
            Thank you for participating in this research.
          </Paragraph>
          {!window.electron && (
            <Paragraph margin="small" size="large" fill>
              You will be redirected in 5 seconds.
            </Paragraph>
          )}
        </Box>
      </Layer>
    </>
  );
};

export default End;
