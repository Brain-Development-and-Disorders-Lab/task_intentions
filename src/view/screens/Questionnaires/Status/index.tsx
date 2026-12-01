/**
 * @file Social status questionnaire screen (`status`), shown when `enableSocialStatusQuestionnaire` is enabled. Asks
 * about friends, party invitations, mean treatment, and social media followers over two pages, and passes the
 * answers to `Handler.status`.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import React, { FC, ReactElement, useState } from "react";
import { Box, Button, Paragraph, TextInput, RadioButtonGroup, Heading } from "grommet";
import { LinkNext } from "grommet-icons";
import type { Screens } from "types";

/**
 * Show the social status questions over two pages. Each page requires all answers before continuing. Number
 * inputs that are not integers are passed as 0.
 * @param {Screens.Status} props `handler`, called with the number of close friends, party invitations (0-7), mean
 * treatment (0-7), followers, and following
 * @return {ReactElement}
 */
const Status: FC<Screens.Status> = (props: Screens.Status): ReactElement => {
  const [currentPage, setCurrentPage] = useState(1);

  // Page 1 answers. -1 means unanswered
  const [closeFriends, setCloseFriends] = useState("");
  const [partyInvitations, setPartyInvitations] = useState(-1);
  const [meanPeople, setMeanPeople] = useState(-1);

  // Page 2 answers
  const [socialMediaFollowers, setSocialMediaFollowers] = useState("");
  const [socialMediaFollowing, setSocialMediaFollowing] = useState("");

  if (currentPage === 1) {
    return (
      <Box
        justify={"center"}
        align={"center"}
        gap={"small"}
        style={{ maxWidth: "70%", margin: "auto" }}
        animation={["fadeIn"]}
      >
        <Heading level={3} margin="small" fill>
          Please answer the following questions:
        </Heading>

        <Paragraph margin="small" size="large" fill>
          How many close friends do you have?
        </Paragraph>
        <Box pad={"xsmall"} border={{ color: "transparent", size: "large" }} round>
          <TextInput
            type="number"
            value={closeFriends}
            onChange={event => setCloseFriends(event.target.value)}
            placeholder="Enter number"
            style={{ textAlign: "center" }}
          />
        </Box>

        <Paragraph margin="small" size="large" fill>
          How often do you get invited to parties?
        </Paragraph>
        <Box pad={"xsmall"} border={{ color: "transparent", size: "large" }} round>
          <Box direction="column" align="center" gap="small" width="100%">
            <Box direction="column" align="center" gap="xsmall" width="100%">
              <Box justify="center" align="center" width="100%">
                <Box direction="column" align="center" gap="xsmall">
                  <Box direction="row" justify="between" width="100%" style={{ minWidth: "500px" }}>
                    <Paragraph size="small" margin="none">
                      Never
                    </Paragraph>
                    <Paragraph size="small" margin="none">
                      All the Time
                    </Paragraph>
                  </Box>

                  <RadioButtonGroup
                    name="party-invitations"
                    direction="row"
                    gap="medium"
                    options={[
                      { label: "0", value: 0 },
                      { label: "1", value: 1 },
                      { label: "2", value: 2 },
                      { label: "3", value: 3 },
                      { label: "4", value: 4 },
                      { label: "5", value: 5 },
                      { label: "6", value: 6 },
                      { label: "7", value: 7 },
                    ]}
                    value={partyInvitations === -1 ? undefined : partyInvitations}
                    onChange={event => setPartyInvitations(Number(event.target.value))}
                  />
                </Box>
              </Box>
            </Box>
          </Box>
        </Box>

        <Paragraph margin="small" size="large" fill>
          How often are people mean to you at school or work?
        </Paragraph>
        <Box pad={"xsmall"} border={{ color: "transparent", size: "large" }} round>
          <Box direction="column" align="center" gap="small" width="100%">
            <Box direction="column" align="center" gap="xsmall" width="100%">
              <Box justify="center" align="center" width="100%">
                <Box direction="column" align="center" gap="xsmall">
                  <Box direction="row" justify="between" width="100%" style={{ minWidth: "500px" }}>
                    <Paragraph size="small" margin="none">
                      Never
                    </Paragraph>
                    <Paragraph size="small" margin="none">
                      All the Time
                    </Paragraph>
                  </Box>

                  <RadioButtonGroup
                    name="mean-people"
                    direction="row"
                    gap="medium"
                    options={[
                      { label: "0", value: 0 },
                      { label: "1", value: 1 },
                      { label: "2", value: 2 },
                      { label: "3", value: 3 },
                      { label: "4", value: 4 },
                      { label: "5", value: 5 },
                      { label: "6", value: 6 },
                      { label: "7", value: 7 },
                    ]}
                    value={meanPeople === -1 ? undefined : meanPeople}
                    onChange={event => setMeanPeople(Number(event.target.value))}
                  />
                </Box>
              </Box>
            </Box>
          </Box>
        </Box>

        <Box margin={"none"} pad={"none"} border={{ color: "transparent", size: "large" }} round>
          <Button
            primary
            color="button"
            label="Continue"
            disabled={closeFriends.trim() === "" || partyInvitations === -1 || meanPeople === -1}
            icon={<LinkNext />}
            reverse
            onClick={() => {
              setCurrentPage(2);
            }}
          />
        </Box>
      </Box>
    );
  }

  return (
    <Box
      justify={"center"}
      align={"center"}
      gap={"small"}
      style={{ maxWidth: "72%", margin: "auto" }}
      animation={["fadeIn"]}
    >
      <Heading level={3} margin="small" fill>
        Please answer the following questions:
      </Heading>

      <Paragraph margin="small" size="large" fill>
        Across all social media accounts, how many <b>followers</b> do you have?
      </Paragraph>
      <Box pad={"xsmall"} border={{ color: "transparent", size: "large" }} round>
        <TextInput
          type="number"
          value={socialMediaFollowers}
          onChange={event => setSocialMediaFollowers(event.target.value)}
          placeholder="Enter number"
          style={{ textAlign: "center" }}
        />
      </Box>

      <Paragraph margin="small" size="large" fill>
        Across all social media accounts, how many people are you <b>following</b>?
      </Paragraph>
      <Box pad={"xsmall"} border={{ color: "transparent", size: "large" }} round>
        <TextInput
          type="number"
          value={socialMediaFollowing}
          onChange={event => setSocialMediaFollowing(event.target.value)}
          placeholder="Enter number"
          style={{ textAlign: "center" }}
        />
      </Box>

      <Box margin={"none"} pad={"none"} border={{ color: "transparent", size: "large" }} round>
        <Button
          primary
          color="button"
          label="Submit"
          disabled={socialMediaFollowers.trim() === "" || socialMediaFollowing.trim() === ""}
          icon={<LinkNext />}
          reverse
          onClick={() => {
            props.handler(
              parseInt(closeFriends) || 0,
              partyInvitations,
              meanPeople,
              parseInt(socialMediaFollowers) || 0,
              parseInt(socialMediaFollowing) || 0
            );
          }}
        />
      </Box>
    </Box>
  );
};

export default Status;
