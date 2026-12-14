/**
 * @file `Compute` class, which runs the R model that generates the stage two partner in the
 * browser with WebR. The model fits the participant's stage one choices, then picks a partner whose
 * choices agree with the participant's on a share of the stage two trials: 30-50% for the original
 * model, and an agreement window (30-50% by default) for the alternative model.
 *
 * There are two versions of the R model, and one is chosen when the class is created:
 *
 * - `"original"` (`FUNCTIONS`, the default): the model used up to v1.7.13, with the 30-50% window.
 * - `"alternative"` (`FUNCTIONS_ALTERNATIVE`): the collaborator's alternative version. Set with the
 *   `useAlternativeMatching` manipulation. Differences from the original:
 *
 *   1. Each partner's agreement is compared with that partner (the original compared partner i - 1,
 *      then used partner i).
 *   2. Partners are simulated on the 54 `Phase == 2` trials (the original used rows 1-54 of
 *      `MODEL_DATA`: the 36 stage one trials and the first 18 stage two trials).
 *   3. Agreement is the expected agreement from the choice probabilities of the participant and the
 *      partner, not the agreement of one random simulation of each.
 *   4. A partner is drawn with `sample.int`, so a single eligible partner is drawn correctly, and if
 *      none is eligible a partner closest to the middle of the window is used.
 *   5. The partner's 54 shown choices are redrawn (up to 100 times) until their expected agreement
 *      with the participant's choice probabilities is also within the window.
 *   6. The agreement window can be set, as a range or a median (`AgreementWindow`). It must lie
 *      within 20-80% (`AGREEMENT_LIMITS`), where partners can be found for most participants. The
 *      default is the original 30-50%. `src/index.tsx`
 *      gives the range from the `partnerSimilarityLower` and `partnerSimilarityUpper`
 *      manipulations.
 *   7. The partner grid is alpha 0-16 and beta -16 to 16 in steps of 1 (the original used steps of
 *      2), 528 partners. `precan_partners` builds their choices directly from the choice
 *      probabilities, which is faster than the original loop.
 *
 * Use `new Compute()` for the original, and `new Compute({ model: "alternative" })`,
 * `new Compute({ model: "alternative", agreementWindow: { median: 40 } })` or
 * `new Compute({ model: "alternative", agreementWindow: { lower: 20, upper: 40 } })` for the
 * alternative. `getComputeOptions` gives the options from the manipulations.
 *
 * The agreement window is resolved once, in the constructor. An invalid window makes `setup` reject
 * with a `ComputeError`, before WebR starts.
 *
 * `setup` and `runModel` each run once and return the same promise to every caller. A step that
 * fails, or exceeds its time limit, rejects with a `ComputeError` that names the step.
 *
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import type { ModelInput, ModelResponse, ModelResult } from "types";
import consola from "consola";
import { WebR } from "webr";
import { WebRDataJsNode } from "webr/dist/webR/robj";

// Time limits in ms. A step that exceeds its limit is reported as stalled.
const SETUP_TIME_LIMIT = 3 * 60 * 1000;
const MODEL_TIME_LIMIT = 3 * 60 * 1000;

// Version of the R model: `FUNCTIONS` ("original") or `FUNCTIONS_ALTERNATIVE` ("alternative")
export type MatchingModel = "original" | "alternative";

// Limits of the agreement window, in percent. Outside 20-80%, simulations found no partner in the
// window for many participants, as their own choices are not predictable enough.
// `AGREEMENT_LIMITS` in `electron/config.js` repeats them.
export const AGREEMENT_LIMITS = { lower: 20, upper: 80 };

/**
 * How often, in percent of stage two trials, the partner should make the same choice as the
 * participant. Used only by the alternative model. 50% is what a partner choosing at random would
 * give. Give either:
 * - a range: `{ lower: 20, upper: 40 }` selects partners with agreement between 20% and 40%, or
 * - a median: `{ median: 40 }` selects partners within `width` of it, `width` being 10 unless
 *   given, so `{ median: 40 }` is 30-50% and `{ median: 40, width: 5 }` is 35-45%. The median is
 *   in steps of 10.
 * The window must lie within `AGREEMENT_LIMITS` (20-80%), so with the default width the median is
 * 30-70. The bounds are exclusive. If no partner is in the window, a partner closest to its middle
 * is used.
 */
export type AgreementWindow = { lower: number; upper: number } | { median: number; width?: number };

// The original window: agreement between 30% and 50%
export const DEFAULT_AGREEMENT_WINDOW: { lower: number; upper: number } = { lower: 30, upper: 50 };

/**
 * Convert an `AgreementWindow` to lower and upper proportions (0-1) for the R model, checking it
 * @param {AgreementWindow} agreementWindow the range or median, in percent
 * @return {{ lower: number, upper: number }} the bounds as proportions
 * @throws {Error} if a range is not finite or lower is not below upper, a median is not a multiple
 * of 10, a width is not above 0, or the window is not within `AGREEMENT_LIMITS`
 */
export const resolveAgreementWindow = (agreementWindow: AgreementWindow): { lower: number; upper: number } => {
  let lower: number;
  let upper: number;
  if ("median" in agreementWindow) {
    const { median } = agreementWindow;
    const width = agreementWindow.width ?? 10;
    if (!Number.isFinite(median) || median % 10 !== 0) {
      throw new Error(`agreement median must be in steps of 10, not ${median}`);
    }
    if (!Number.isFinite(width) || width <= 0) {
      throw new Error(`agreement width must be above 0, not ${width}`);
    }
    lower = median - width;
    upper = median + width;
  } else {
    ({ lower, upper } = agreementWindow);
    if (!Number.isFinite(lower) || !Number.isFinite(upper) || lower >= upper) {
      throw new Error(`agreement range must have lower below upper, not ${lower}-${upper}`);
    }
  }
  if (lower < AGREEMENT_LIMITS.lower || upper > AGREEMENT_LIMITS.upper) {
    throw new Error(
      `agreement window ${lower}-${upper}% must be within ${AGREEMENT_LIMITS.lower}-${AGREEMENT_LIMITS.upper}%`
    );
  }
  return { lower: lower / 100, upper: upper / 100 };
};

// Options of the `Compute` constructor
export type ComputeOptions = {
  // Version of the R model, "original" unless given
  model?: MatchingModel;
  // Agreement window of the alternative model, `DEFAULT_AGREEMENT_WINDOW` unless given. Not used by
  // the original model.
  agreementWindow?: AgreementWindow;
};

// Manipulations read by `getComputeOptions`. On Gorilla they can be text, such as "true" or "40".
type MatchingManipulations = {
  useAlternativeMatching: unknown;
  partnerSimilarityLower: unknown;
  partnerSimilarityUpper: unknown;
};

/**
 * Read a boolean manipulation, which Gorilla can give as the text "true" or "false"
 * @param {unknown} value the manipulation value
 * @return {boolean} true for `true` or the text "true", ignoring case and surrounding whitespace
 */
const isTrue = (value: unknown): boolean => value === true || String(value).trim().toLowerCase() === "true";

/**
 * Get the `Compute` options from the manipulations. The partner similarity range is used only with
 * `useAlternativeMatching`. Otherwise it is ignored, and a console warning is logged if it differs
 * from `DEFAULT_AGREEMENT_WINDOW`.
 * @param {MatchingManipulations} manipulations the `useAlternativeMatching`,
 * `partnerSimilarityLower` and `partnerSimilarityUpper` manipulations
 * @return {ComputeOptions} the options. With `useAlternativeMatching`, an invalid range is passed
 * on, and `setup` rejects.
 */
export const getComputeOptions = (manipulations: MatchingManipulations): ComputeOptions => {
  // Gorilla gives number manipulations as text, so they are converted here
  const lower = Number(manipulations.partnerSimilarityLower);
  const upper = Number(manipulations.partnerSimilarityUpper);

  if (isTrue(manipulations.useAlternativeMatching)) {
    return { model: "alternative", agreementWindow: { lower, upper } };
  }

  if (lower !== DEFAULT_AGREEMENT_WINDOW.lower || upper !== DEFAULT_AGREEMENT_WINDOW.upper) {
    consola.warn(
      `partnerSimilarityLower and partnerSimilarityUpper (${manipulations.partnerSimilarityLower}-` +
        `${manipulations.partnerSimilarityUpper}) are ignored, as useAlternativeMatching is false`
    );
  }
  return { model: "original" };
};

// R packages loaded by the model script. Installed from the CDN when offline packages are not
// used, and checked after installation.
const REQUIRED_PACKAGES = ["matlab", "jsonlite", "doParallel", "dplyr", "logger"];

/**
 * Check whether to load WebR and the R packages from the build rather than the r-wasm CDN. The
 * Electron app and `pnpm start` serve the whole build. On Gorilla only `index.js` is uploaded, so
 * the CDN is used.
 * @return {boolean} true in Electron and the development server
 */
export const shouldUseOfflinePackages = (): boolean =>
  window.electron !== undefined || process.env.NODE_ENV === "development";

// Locations of the WebR runtime and R package repository copied into the build by webpack, used
// with offline packages
const OFFLINE_BASE_URL = new URL("webr/", document.baseURI).href;
const OFFLINE_REPOSITORY_URL = new URL("packages", document.baseURI).href;

// Installs the R packages and their dependencies from the offline repository
const INSTALL_PACKAGES = `webr::install("matlab")
webr::install("codetools")
webr::install("iterators")
webr::install("jsonlite")
webr::install("foreach")
webr::install("doParallel")
webr::install("cli")
webr::install("generics")
webr::install("glue")
webr::install("lifecycle")
webr::install("magrittr")
webr::install("pillar")
webr::install("R6")
webr::install("rlang")
webr::install("tibble")
webr::install("tidyselect")
webr::install("utf8")
webr::install("fansi")
webr::install("vctrs")
webr::install("pkgconfig")
webr::install("withr")
webr::install("dplyr")
webr::install("logger")
`;

// Trials of the three stages, by `Phase`. The 54 stage two trials are used to simulate the partners.
const MODEL_DATA = `,ID,Trial,Option1_PPT,Option1_Partner,Option2_PPT,Option2_Partner,PPTActions,Action,Correct,FixActions,Phase
1,NA,1,6,6,10,6,2,1,NA,NA,1
2,NA,2,7,7,10,7,1,1,NA,NA,1
3,NA,3,8,8,10,8,2,1,NA,NA,1
4,NA,4,6,6,6,2,1,1,NA,NA,1
5,NA,5,7,7,7,2,1,1,NA,NA,1
6,NA,6,8,8,8,2,1,1,NA,NA,1
7,NA,7,6,2,8,6,2,2,NA,NA,1
8,NA,8,7,2,8,6,1,2,NA,NA,1
9,NA,9,8,2,9,6,2,2,NA,NA,1
10,NA,10,12,8,8,8,1,2,NA,NA,1
11,NA,11,12,9,9,9,2,2,NA,NA,1
12,NA,12,12,10,10,10,2,2,NA,NA,1
13,NA,13,8,5,8,8,2,2,NA,NA,1
14,NA,14,9,5,9,9,2,2,NA,NA,1
15,NA,15,10,5,10,10,2,2,NA,NA,1
16,NA,16,10,6,8,2,1,2,NA,NA,1
17,NA,17,11,6,9,2,1,2,NA,NA,1
18,NA,18,12,6,10,2,2,2,NA,NA,1
19,NA,19,4,4,8,4,2,1,NA,NA,1
20,NA,20,5,5,8,5,2,1,NA,NA,1
21,NA,21,6,6,8,6,2,1,NA,NA,1
22,NA,22,5,5,5,1,1,1,NA,NA,1
23,NA,23,6,6,6,1,2,1,NA,NA,1
24,NA,24,7,7,7,1,1,1,NA,NA,1
25,NA,25,5,1,7,5,1,2,NA,NA,1
26,NA,26,6,1,7,5,1,2,NA,NA,1
27,NA,27,7,1,8,5,2,2,NA,NA,1
28,NA,28,10,6,6,6,1,2,NA,NA,1
29,NA,29,10,7,7,7,1,2,NA,NA,1
30,NA,30,10,8,8,8,1,2,NA,NA,1
31,NA,31,6,3,6,6,2,2,NA,NA,1
32,NA,32,7,3,7,7,1,2,NA,NA,1
33,NA,33,8,3,8,8,1,2,NA,NA,1
34,NA,34,9,5,7,1,1,2,NA,NA,1
35,NA,35,10,5,8,1,1,2,NA,NA,1
36,NA,36,11,5,9,1,1,2,NA,NA,1
37,NA,37,6,6,10,6,2,1,0,2,2
38,NA,38,7,7,10,7,2,1,0,1,2
39,NA,39,8,8,10,8,1,1,1,1,2
40,NA,40,6,6,6,2,1,1,1,1,2
41,NA,41,7,7,7,2,1,1,1,1,2
42,NA,42,8,8,8,2,1,1,1,1,2
43,NA,43,6,2,8,6,2,2,1,2,2
44,NA,44,7,2,8,6,2,2,1,2,2
45,NA,45,8,2,9,6,1,2,0,2,2
46,NA,46,12,8,8,8,1,2,0,1,2
47,NA,47,12,9,9,9,2,2,1,2,2
48,NA,48,12,10,10,10,2,2,1,1,2
49,NA,49,8,5,8,8,2,2,1,1,2
50,NA,50,9,5,9,9,2,2,1,2,2
51,NA,51,10,5,10,10,2,2,1,1,2
52,NA,52,10,6,8,2,1,1,1,2,2
53,NA,53,11,6,9,2,1,1,1,1,2
54,NA,54,12,6,10,2,1,1,1,1,2
55,NA,55,10,6,6,6,2,2,1,2,2
56,NA,56,10,7,7,7,2,2,1,2,2
57,NA,57,10,8,8,8,1,2,0,1,2
58,NA,58,6,2,6,6,2,2,1,2,2
59,NA,59,7,2,7,7,2,2,1,2,2
60,NA,60,8,2,8,8,2,2,1,2,2
61,NA,61,8,6,6,2,1,1,1,1,2
62,NA,62,8,6,7,2,1,1,1,2,2
63,NA,63,9,6,8,2,1,1,1,1,2
64,NA,64,8,8,12,8,1,1,1,1,2
65,NA,65,9,9,12,9,1,1,1,1,2
66,NA,66,10,10,12,10,2,1,0,2,2
67,NA,67,8,8,8,5,1,1,1,2,2
68,NA,68,9,9,9,5,1,1,1,1,2
69,NA,69,10,10,10,5,1,1,1,1,2
70,NA,70,8,2,10,6,2,2,1,2,2
71,NA,71,9,2,11,6,2,2,1,1,2
72,NA,72,10,2,12,6,2,2,1,2,2
73,NA,73,4,4,8,4,1,1,1,1,2
74,NA,74,5,5,8,5,1,1,1,1,2
75,NA,75,6,6,8,6,1,1,1,1,2
76,NA,76,5,5,5,1,1,1,1,1,2
77,NA,77,6,6,6,1,1,1,1,1,2
78,NA,78,7,7,7,1,1,1,1,1,2
79,NA,79,5,1,7,5,2,2,1,1,2
80,NA,80,6,1,7,5,2,2,1,1,2
81,NA,81,7,1,8,5,2,2,1,1,2
82,NA,82,10,6,6,6,2,2,1,1,2
83,NA,83,10,7,7,7,2,2,1,2,2
84,NA,84,10,8,8,8,2,2,1,2,2
85,NA,85,6,3,6,6,2,2,1,2,2
86,NA,86,7,3,7,7,2,2,1,2,2
87,NA,87,8,3,8,8,2,2,1,2,2
88,NA,88,9,5,7,1,1,1,1,1,2
89,NA,89,10,5,8,1,1,1,1,1,2
90,NA,90,11,5,9,1,1,1,1,1,2
91,NA,91,6,6,10,6,1,1,NA,NA,3
92,NA,92,7,7,10,7,2,1,NA,NA,3
93,NA,93,8,8,10,8,1,1,NA,NA,3
94,NA,94,6,6,6,2,1,1,NA,NA,3
95,NA,95,7,7,7,2,2,1,NA,NA,3
96,NA,96,8,8,8,2,1,1,NA,NA,3
97,NA,97,6,2,8,6,2,2,NA,NA,3
98,NA,98,7,2,8,6,2,2,NA,NA,3
99,NA,99,8,2,9,6,2,2,NA,NA,3
100,NA,100,12,8,8,8,1,2,NA,NA,3
101,NA,101,12,9,9,9,1,2,NA,NA,3
102,NA,102,12,10,10,10,1,2,NA,NA,3
103,NA,103,8,5,8,8,2,2,NA,NA,3
104,NA,104,9,5,9,9,2,2,NA,NA,3
105,NA,105,10,5,10,10,2,2,NA,NA,3
106,NA,106,10,6,8,2,1,2,NA,NA,3
107,NA,107,11,6,9,2,2,2,NA,NA,3
108,NA,108,12,6,10,2,1,2,NA,NA,3
109,NA,109,4,4,8,4,1,1,NA,NA,3
110,NA,110,5,5,8,5,2,1,NA,NA,3
111,NA,111,6,6,8,6,2,1,NA,NA,3
112,NA,112,5,5,5,1,1,1,NA,NA,3
113,NA,113,6,6,6,1,1,1,NA,NA,3
114,NA,114,7,7,7,1,1,1,NA,NA,3
115,NA,115,5,1,7,5,1,2,NA,NA,3
116,NA,116,6,1,7,5,1,2,NA,NA,3
117,NA,117,7,1,8,5,2,2,NA,NA,3
118,NA,118,10,6,6,6,1,2,NA,NA,3
119,NA,119,10,7,7,7,2,2,NA,NA,3
120,NA,120,10,8,8,8,1,2,NA,NA,3
121,NA,121,6,3,6,6,2,2,NA,NA,3
122,NA,122,7,3,7,7,2,2,NA,NA,3
123,NA,123,8,3,8,8,2,2,NA,NA,3
124,NA,124,9,5,7,1,2,2,NA,NA,3
125,NA,125,10,5,8,1,1,2,NA,NA,3
126,NA,126,11,5,9,1,1,2,NA,NA,3`;

// Original R model, used by default. Defines `model_wrapper`, then simulates the choices of every
// candidate partner (`precan_df`) when evaluated.
const FUNCTIONS = `
# Barnby (2022) Inequality Aversion and Paranoia
#
# Joe Barnby joe.barnby@rhul.ac.uk 2022

library(jsonlite)
library(doParallel)
library(dplyr)
library(logger)

# Phase 1 Fly Fitting -----------------------------------------------------

matching_partner_incremental_fit <- function(phase1data, precan_df, shuffle = T, file_loc = F){

  if(file_loc == T){
    phase1data <- read.csv(phase1data)
  } else {
    phase1data <- phase1data
  }

    cat('NEWLINE *** FITTING PARTICIPANT ***NEWLINE')

  phase1pars <- set_up_beliefs() %>%
                incremental_fit(data = phase1data) %>%
                marginalise()

    cat('NEWLINE PARTICIPANT PARAMETERS ARE',phase1pars,'NEWLINE')
    cat('NEWLINE *** CREATING OPTIMAL PARTNER ***NEWLINE')

  participant_decisions <- simulate_phase_decisions(phase1pars,
                                                      precan_df %>%
                                                        mutate(ID = NA, Trial = 1:54, Phase = 2) %>%
                                                        dplyr::select(ID, Trial, ppt1:par2, Phase, everything()),
                                                      phase = 2)
    bound_dfs <- participant_decisions %>%
      cbind(precan_df %>% dplyr::select(-ppt1:-par2))
    n_p <- length(bound_dfs %>% dplyr::select(-ppt1:-Ac))
    similarity_vec <- rep(NA, n_p)
    for(i in 1:n_p){
      similarity_vec[i] <- bound_dfs %>%
        mutate(correct = ifelse(Ac == bound_dfs[,(i+4)], 1, 0)) %>%
        summarise(correct = sum(correct)/54) %>%
        as.numeric()
    }

    index_part_1 <- which((similarity_vec > 0.3 & similarity_vec < 0.5), arr.ind = T)
    index_part   <- sample(index_part_1, 1)

    cat("NEWLINE PARTNER'S PARAMETERS ARE",colnames(bound_dfs)[index_part+5], "NEWLINENEWLINE")

    partner_decisions <- bound_dfs %>%
      dplyr::select(1:4, index_part+5) %>%
      rename(Ac = 5)

    if (shuffle == T) {
      set.seed(156)
      row <- sample(nrow(partner_decisions))
      partner_decisions <- partner_decisions[row, ]
      partner_decisions
    }

  return(list(
    phase1pars, # Participant parameters
    colnames(bound_dfs)[index_part + 5], # Partner parameters
    partner_decisions # Partner decisions, phase 2
  ))

}

matching_partner_phase2 <- function(Phase1Data, data, shuffle = F, file_loc = F){

  if(file_loc == T){
    exampleData <- read.csv(Phase1Data)
  } else if(file_loc == F){
    exampleData <- Phase1Data
  }

    cat('NEWLINENEWLINE *** ESTIMATING PARTICIPANT PREFERENCES ***NEWLINENEWLINE')

  phase1ppt         <- fit_participant_pars_phase1(exampleData)
  phase1par         <- phase1ppt

    cat('NEWLINE PARTICIPANT PARAMETERS ARE',phase1par,'NEWLINE')
    cat('NEWLINE *** CREATING OPTIMAL PARTNER ***NEWLINE')

  partner_parms     <- gridsearch_for_partner_phase2(phase1par, data)
  partner_parms

    cat("NEWLINE PARTNER'S PARAMETERS ARE",partner_parms, "NEWLINE")
    cat('NEWLINE *** SIMULATING PARTNER DECISIONS ***NEWLINENEWLINE')

  partner_decisions <- simulate_phase_decisions(partner_parms, data)
  partici_decisions <- simulate_phase_decisions(phase1ppt, data)

    cat('NEWLINE Done NEWLINE')

  if(shuffle == T){
  set.seed(156)
  row <- sample(nrow(partner_decisions))
  partner_decisions <- partner_decisions[row,]
  partner_decisions
  }

  return(list(PPTp = phase1ppt,
              PARp = partner_parms,
              PPTd = partici_decisions,
              PARd = partner_decisions %>% rename(AcPar = 5)))

}

matching_partner_phase1 <- function(Phase1Data, data, file_loc = T, shuffle = T){

  if(file_loc == T){

  test_data_real <- read.csv(Phase1Data)

  test_data_phase1 <- test_data_real %>%
    as_tibble() %>%
    rename(ID = Participant.Public.ID
           ) %>%
    mutate(ID = as.character(ID), Phase = 1) %>%
    dplyr::select(ID, trial,
                  s1 = playerPoints_option1, o1 = partnerPoints_option1,
                  s2 = playerPoints_option2, o2 = partnerPoints_option2,
                  PPTANS = selectedOption_player, Phase) %>%
    filter(!is.na(trial)) %>%
    slice(1:36) %>%
    dplyr::select(ID, trial, s1:o2,PPTANS, Phase)
    } else { test_data_phase1 <- as.data.frame(Phase1Data) %>% rename(PPTANS = 7)}

    cat('NEWLINE *** CREATING OPTIMAL PARTNER ***NEWLINE')

  partner_parms     <- gridsearch_for_partner_phase1(test_data_phase1)
  partner_parms2    <- as.numeric(partner_parms[1:2])

    cat("NEWLINE PARTNER'S PARAMETERS ARE",partner_parms, "NEWLINE")
    cat('NEWLINE *** SIMULATING PARTNER DECISIONS ***NEWLINENEWLINE')

  partner_decisions <- simulate_phase_decisions(partner_parms2, data, phase = 2)
  partici_decisions <- test_data_phase1

    cat('NEWLINE Done NEWLINE')

  if(shuffle == T){
  set.seed(156)
  row <- sample(nrow(partner_decisions))
  partner_decisions <- partner_decisions[row,]
  partner_decisions
  }

  return(list(PARp = partner_parms,
              PPTd = partici_decisions,
              PARd = partner_decisions %>% rename(AcPar = 5)))

}

ABA_Phase1_Only <- function(parms, data, sim = 0){

  # Initialise

  res = 30; # resolution of belief grid
  T1  = length(data %>% filter(Phase == 1) %>% rownames());  # trials for phase 1

  #Phase 1
  alpha            = parms[1];
  beta             = parms[2];
  alpha_v          = parms[3];
  beta_v           = parms[4];

  # grid for a subjects beliefs over their preferences in phase 1
  #parameters space of alpha and beta
  grid <- matlab::meshgrid(seq(0, res, 0.125),seq(-res, res, 0.25));
  alpha_grid <- grid$x
  beta_grid  <- grid$y

  #generate standardised grid to form priors for preferences
  pabg <- dnorm(alpha_grid,alpha,alpha_v)*dnorm(beta_grid,beta,beta_v);
  pabg <- pabg / sum(as.vector(pabg));

  # initialised dummy values

  lik1        <- 0;   # likelihood for choices in phase 1
  prob1       <- rep(NA, T1)
  simA        <- rep(NA, T1)
  LL          <- 0

  # Phase 1 choices of the participant

    for (t in 1:T1){

    s1 = as.numeric(data[t, 3]/10);
    o1 = as.numeric(data[t, 4]/10);
    s2 = as.numeric(data[t, 5]/10);
    o2 = as.numeric(data[t, 6]/10);

    val1 = alpha_grid*s1 + beta_grid*max(s1-o1,0) ;
    val2 = alpha_grid*s2 + beta_grid*max(s2-o2,0) ;

    pchoose1=(1/(1+exp(-(val1 - val2)))); # probability of 1
    tmp_ppt=pchoose1 * pabg;
    subject_netp1 = sum(as.vector(tmp_ppt));
    simA[t] = sample(c(1,2),1, prob = c(subject_netp1, 1-subject_netp1));

      if (sim){
        actual_choice = simA[t];
      } else {
        actual_choice = data[t, 7];
      }

      if (actual_choice==1){
      lik1 = lik1 + log(subject_netp1); # log likelihood of 1
      prob1[t] = subject_netp1;
      } else {
      lik1 = lik1 + log(1-subject_netp1);
      prob1[t] = 1-subject_netp1;
      }

    }

    LL = lik1

      if(sim){
      return(list(Actions = simA, Prob1 = prob1, LL = LL))
      } else {
      return(LL)
      }

} # end of function

ABA_wrapper_Phase1_Only <- function(ParM, datAr, scbeta0=-1,details=0){

  parM <- as.vector(ParM) # in case it's inputted in another format
  parn <- length(parM)

  if ((scbeta0[1] < 0) && !is.na(scbeta0)){
    # i.e. a number, but not a valid scaled distr. param.,
    # which means 'use default, weak regularizing priors'
    scbeta0 <- matrix(c(1.05,1.05,0, 30,
                        1.05,1.05,-30, 30,
                        1.05,1.05,0.01, 10,
                        1.05,1.05,0.01, 10
    ),
    nrow=4, ncol=parn)

    if(details){
      colnames(scbeta0) <-   c('alphappt', 'betappt', 'alphasd', 'betasd')
      rownames(scbeta0) <-   c('ashape','bshape','min','max')
    }
  }

  # Cacl. the log prior for MAP purposes etc, all calc'd in short form:
  mSLPrior <- 0;
  if (length(scbeta0)>1){
    mSLPrior <- mSLPrior - sum(dbetasc( parM,
                                        scbeta0[1,1:parn],scbeta0[2,1:parn],
                                        scbeta0[3,1:parn],scbeta0[4,1:parn], log=TRUE));
  }

  if (!details){
    if (mSLPrior == Inf){  # If we are in an a priori prohibited parameter region
      # do not attempt to calculate the likelihood - it will be nonsense anyway.
      return(Inf);
    } else {
      return(mSLPrior - ABA_Phase1_Only(ParM,datAr,sim=0))
    }
  } else {
    res = list();
    res[[2]] <- scbeta0;
    res[[3]] <- ParM;        res[[4]] <- datAr;
    if (mSLPrior == Inf){
      res[[1]] <- Inf; res[[5]] <- NA;
    } else {
      res[[5]] <- ABA_Phase1_Only(ParM,datAr,sim=0);
      res[[1]] <- mSLPrior - res[[5]];
    }
    names(res) <- c('sLP','scbeta0','par','dat','sLL')
    return(res)
  }


} # end of function

fit_participant_pars_phase1 <- function(data){

    # Take phase 1 trials only
    Phase1Trials<- data %>% filter(Phase == 1)

    # Select some random starting pars
    rand_par0    <- rep(NA, 4)
    rand_par0[1] <- mysamp(1, 2, 4, 0, 30, 1000)
    rand_par0[2] <- mysamp(1, 0, 4, -30, 30, 1000)
    rand_par0[3] <- mysamp(1, 2, 4, 0, 10, 1000)
    rand_par0[4] <- mysamp(1, 2, 4, 0, 10, 1000)

    #SANNpar <- optim(rand_par0,
    #                 ABA_wrapper_Phase1_Only,
    #                 datAr = Phase1Trials,
    #                 scbeta0 = -1,
    #                 method = 'SANN',
    #                 control = list(maxit = 100, trace = 100, temp = 100, REPORT = T))

    #cat('NEWLINE SANN estimates are', SANNpar$par, 'NEWLINE')

    OPTIMpar<- optim(rand_par0, #SANNpar$par,
                     ABA_wrapper_Phase1_Only,
                     datAr = Phase1Trials,
                     scbeta0 = -1,
                     control = list(maxit = 500, trace = 10, REPORT = T))

    return(OPTIMpar$par)

}

gridsearch_for_partner_phase2 <- function(phase1par, data, cores = 4, res = 30, by = 1){

  alpha = c(0, 5, 10, 15, 20)
  beta = c(-30, -20, -10, 0, 10, 20, 30)
  #res = 30
  #by  = 1
  mat = matrix(NA, length(alpha), length(beta))
  cor = simulate_phase_decisions(phase1par, data) %>% rename(PPTANS = Ac)
  doParallel::registerDoParallel(cores = cores)

  for (i in 1:length(alpha)){
    beta_sweep <- foreach (j = 1:length(beta), .combine = rbind)%dopar%{

      test_run <- simulate_phase_decisions(c(alpha[i], beta[j]), data, phase = 2)
      check_cor<- cbind(cor, test_run[,5])
      check_cor %>%
        mutate(Same = ifelse(PPTANS == Ac, 1, 0)) %>%
        summarise(TotalCorrect = sum(Same)/54) %>%
        as.numeric()

    }

    mat[i,] <- as.numeric(beta_sweep)

  }

  series_par <- which.min(c(mat[1,1],mat[5,4], mat[1,7]))
  if(series_par == 1) {
    Partner = 'Prosocial'; beta = -20; alpha = 0
  }else if(series_par==2){
    Partner = 'Individualist'; beta = 0; alpha = 20
  }else{
    Partner ='Competitive'; beta = 20; alpha = 0}

  cat('NEWLINE PARTNER IS ',Partner,'NEWLINE')

  return(c(alpha, beta))
}

gridsearch_for_partner_phase1 <- function(phase1_data, cores = 4){

  alpha = c(0, 5, 10, 15, 20)
  beta = c(-30, -20, -10, 0, 10, 20, 30)
  mat = matrix(NA, length(alpha), length(beta))

  doParallel::registerDoParallel(cores = cores)

  for (i in 1:length(alpha)){
    beta_sweep <- foreach (j = 1:length(beta), .combine = rbind)%dopar%{

      test_run <- simulate_phase_decisions(c(alpha[i], beta[j]), phase1_data, phase = 1)
      check_cor<- cbind(phase1_data, test_run[,5])
      check_cor %>%
        mutate(Same = ifelse(PPTANS == Ac, 1, 0)) %>%
        summarise(TotalCorrect = sum(Same)/36) %>%
        as.numeric()

    }
    mat[i,] <- as.numeric(beta_sweep)

  }

  series_par <- which.min(c(mat[1,1],mat[5,4], mat[1,7]))
  if(series_par == 1) {Partner = 'Prosocial'; beta = -30; alpha = 0
  }else if(series_par==2){ Partner = 'Individualist' ; beta = 0; alpha = 30
  }else{Partner ='Competitive'; beta = 30; alpha = 0}

  cat('NEWLINE PARTNER IS ',Partner,'NEWLINE')
  return(c(alpha, beta, Partner))
}

simulate_phase_decisions <- function(parms, data, phase = 2){

  # Initialise

  res = 30; # resolution of belief grid
  T1  = length(data %>% filter(Phase == phase) %>% rownames());  # trials for phase 1

  #Phase 1
  alpha            = as.numeric(parms[1])
  beta             = as.numeric(parms[2])

  # initialised dummy values
  decisions        <- data.frame(
    ppt1 = rep(NA, T1),
    par1 = rep(NA, T1),
    ppt2 = rep(NA, T1),
    par2 = rep(NA, T1),
    Ac   = rep(NA, T1)
  )

  if(length(parms) == 3){decisions$type = parms[3]}

  # Phase 1 choices of the participant

    for (t in 1:T1){

    s1 = as.numeric(data[t, 3]/10);
    o1 = as.numeric(data[t, 4]/10);
    s2 = as.numeric(data[t, 5]/10);
    o2 = as.numeric(data[t, 6]/10);

    decisions[t, 1] = s1*10
    decisions[t, 2] = o1*10
    decisions[t, 3] = s2*10
    decisions[t, 4] = o2*10

    val1 = alpha*s1 + beta*max(s1-o1,0) ;
    val2 = alpha*s2 + beta*max(s2-o2,0) ;

    pchoose1=(1/(1+exp(-(val1 - val2)))); # probability of 1
    simA = sample(c(1,2),1, prob = c(pchoose1, 1-pchoose1));

    decisions[t, 5] = simA;

    }

      return(decisions)


} # end of function

precan_partners <- function(data){

  limit             =  16
  alpha             =  seq(0, limit, 2)
  beta              =  seq(-limit, limit, 2)
  partner_types     =  apply(expand.grid(alpha, beta), 1, paste, collapse=" ")
  partner_exclude   =  rep(NA, limit)
  partner_exclude2  =  rep(NA, limit)
  for(i in 1:(limit+1)){partner_exclude[i] = paste(i-1, i-1, sep = ' ')}
  for(i in 1:(limit))  {partner_exclude2[i]= paste(i, -i, sep = ' ')}
  partner_types     =  setdiff(partner_types, c(partner_exclude, partner_exclude2))
  partner_choices   =  list()

  for (i in 1:length(alpha)){

    beta_sweep <- foreach (j = 1:length(beta), .combine = rbind)%dopar%{

      phasedecs <- simulate_phase_decisions(c(alpha[i], beta[j]), data, phase = 2) %>%
        mutate(parsa = alpha[i], parsb = beta[j])

    }

    partner_choices[[i]] <- beta_sweep

  }

  for (i in 1:length(alpha)) {
    partner_choices[[i]] <- split(partner_choices[[i]],partner_choices[[i]]$parsb)
    for(j in 1:length(beta)){
    colnames(partner_choices[[i]][[j]])[5] <- paste(partner_choices[[i]][[j]][1,6], partner_choices[[i]][[j]][1,7])
    partner_choices[[1]][[1]] <- partner_choices[[1]][[1]] %>% mutate(partner_choices[[i]][[j]])
    }
  }

  partner_choices_df <- partner_choices[[1]][[1]] %>%
    dplyr::select(1:4,
      all_of(partner_types)
      )

  return(partner_choices_df)
}

set_up_beliefs  <- function(){

  grid <- matlab::meshgrid(seq(0, 30, 0.125),seq(-30, 30, 0.25));
  alpha_grid <- grid$x
  beta_grid  <- grid$y
  #generate standardised grid to form priors for preferences
  belief_grid <- dnorm(alpha_grid,15,10)*dnorm(beta_grid,0,10);
  belief_grid <- belief_grid / sum(as.vector(belief_grid));

  return(belief_grid)

}

incremental_fit <- function(belief_grid, data){

    #parameters space of alpha and beta
    grid <- matlab::meshgrid(seq(0, 30, 0.125),seq(-30, 30, 0.25));
    alpha_grid <- grid$x
    beta_grid  <- grid$y

    for (t in 1:length(data[,1])){

        s1 = as.numeric(data[t, 3]/10);
        o1 = as.numeric(data[t, 4]/10);
        s2 = as.numeric(data[t, 5]/10);
        o2 = as.numeric(data[t, 6]/10);

        val1 = alpha_grid*s1 + beta_grid*max(s1-o1,0) ;
        val2 = alpha_grid*s2 + beta_grid*max(s2-o2,0) ;

        subject_choice = data[t,7]

          if (subject_choice==1){
            pchoose2=(1./(1+exp(-(val1 - val2)))); # probability of 1
          } else {
            pchoose2=(1./(1+exp(-(val2 - val1)))); # probability of 2
          }

        belief_grid = pchoose2*belief_grid; # Bayes rule
        belief_grid = belief_grid / sum(as.vector(belief_grid)); #normalised distribution

    }

    return(belief_grid)

}

marginalise <- function(belief_grid){

  alpha_vec <- seq(0, 30, 0.125)
  beta_vec  <- seq(-30, 30, 0.25)

  alpha = colSums(belief_grid);
  beta  = rowSums(belief_grid);

  #find the indices of maximum likelihood after seeing the partner
  Ia            = which.max(alpha)
  Ib            = which.max(beta)
  mu_alphapar   = alpha_vec[Ia];
  mu_betapar    = beta_vec[Ib];

  return(c(mu_alphapar, mu_betapar))

}

# Utility -----------------------------------------------------------------

dbetasc <- function(x, shape1, shape2, lo=0, hi=1, ncp=0, log=FALSE){

  xtr <- (x-lo)/(hi-lo); # will work even if hi<lo
  if (log==FALSE) {
    return( dbeta( xtr, shape1, shape2, ncp, log)/abs(hi-lo) );
  }
  else {
    return( dbeta( xtr, shape1, shape2, ncp, log) - log(abs(hi-lo)) );
  }
}

mysamp <- function(n, m, s, lwr, upr, nnorm) {
  samp <- rnorm(nnorm, m, s)
  samp <- samp[samp >= lwr & samp <= upr]
  if (length(samp) >= n) {
    return(sample(samp, n))
  }
  stop(simpleError("Not enough values to sample from. Try increasing nnorm."))
}

# Wrapper function to load in existing variables and data
model_wrapper <- function(participant_responses) {
  return(
    matching_partner_incremental_fit(
        phase1data = participant_responses,
        precan_df,
        shuffle = T,
        file_loc = F)
  )
}

# Setup -----------------------------------------------------------------
full_data <- read.csv(text = paste0("${MODEL_DATA}")) %>% dplyr::select(-X)
precan_df <- precan_partners(full_data)
`;

// R model used with `useAlternativeMatching` (the collaborator's alternative version, see the file
// comment). Defines `model_wrapper`, which also takes the agreement window, then simulates the
// choices of every candidate partner (`precan_df`) and their choice probabilities (`precan_probs`)
// when evaluated.
const FUNCTIONS_ALTERNATIVE = `
# Barnby (2022) Inequality Aversion and Paranoia
#
# Joe Barnby joe.barnby@rhul.ac.uk 2022

library(jsonlite)
library(doParallel)
library(dplyr)
library(logger)

# Phase 1 Fly Fitting -----------------------------------------------------

matching_partner_incremental_fit <- function(phase1data, precan_df, precan_probs, shuffle = T, file_loc = F,
                                             lower = 0.3, upper = 0.5, max_redraws = 100){

  if(file_loc == T){
    phase1data <- read.csv(phase1data)
  } else {
    phase1data <- phase1data
  }

    cat('NEWLINE *** FITTING PARTICIPANT ***NEWLINE')

  phase1pars <- set_up_beliefs() %>%
                incremental_fit(data = phase1data) %>%
                marginalise()

    cat('NEWLINE PARTICIPANT PARAMETERS ARE',phase1pars,'NEWLINE')
    cat('NEWLINE *** CREATING OPTIMAL PARTNER ***NEWLINE')

  # The agreement window must lie within 0.2-0.8 (AGREEMENT_LIMITS in the TypeScript)
  if (!(is.numeric(lower) && is.numeric(upper) && lower >= 0.2 && upper <= 0.8 && lower < upper)) {
    stop(paste('agreement window must lie within 0.2-0.8, not', lower, '-', upper))
  }

  trials <- precan_df %>% dplyr::select(ppt1:par2)

  # Probability that the participant chooses option 1 on each stage two trial
  p_ppt <- choice_prob_1(phase1pars, trials)

  # Expected proportion of trials on which the participant and each partner make the same choice
  expected_agreement <- colMeans(p_ppt * precan_probs + (1 - p_ppt) * (1 - precan_probs))
  in_window <- function(x) x > lower & x < upper

  eligible <- which(in_window(expected_agreement))
  if (length(eligible) == 0) {
    # No partner in the window, as for a participant fitted as choosing at random (every partner's
    # expected agreement is then 0.5): use a partner closest to its midpoint, at random among ties
    distance <- abs(expected_agreement - (lower + upper) / 2)
    eligible <- which(distance - min(distance) < 1e-9)
    cat('NEWLINE NO PARTNER WITHIN THE AGREEMENT WINDOW, USING THE CLOSEST NEWLINE')
  }
  index_part   <- eligible[sample.int(length(eligible), 1)]
  partner_name <- colnames(precan_probs)[index_part]

  # The partner's shown choices are one random run. Redraw it until its expected agreement with the
  # participant's choice probabilities is in the window, keeping the closest run if none is.
  run_agreement <- function(ac) mean(ifelse(ac == 1, p_ppt, 1 - p_ppt))
  partner_ac    <- precan_df[[partner_name]]
  best_ac       <- partner_ac
  redraws       <- 0
  while (!in_window(run_agreement(partner_ac)) && redraws < max_redraws) {
    partner_ac <- ifelse(runif(nrow(trials)) < precan_probs[, index_part], 1, 2)
    if (abs(run_agreement(partner_ac) - (lower + upper) / 2) < abs(run_agreement(best_ac) - (lower + upper) / 2)) {
      best_ac <- partner_ac
    }
    redraws <- redraws + 1
  }
  if (!in_window(run_agreement(partner_ac))) partner_ac <- best_ac

    cat("NEWLINE PARTNER'S PARAMETERS ARE", partner_name,
        "NEWLINE EXPECTED AGREEMENT", round(expected_agreement[index_part], 3),
        "NEWLINE AGREEMENT OF SHOWN CHOICES", round(run_agreement(partner_ac), 3),
        "AFTER", redraws, "REDRAWS NEWLINENEWLINE")

    partner_decisions <- trials %>% mutate(Ac = partner_ac)

    if (shuffle == T) {
      set.seed(156)
      row <- sample(nrow(partner_decisions))
      partner_decisions <- partner_decisions[row, ]
      partner_decisions
    }

  return(list(
    phase1pars, # Participant parameters
    partner_name, # Partner parameters
    partner_decisions # Partner decisions, phase 2
  ))

}

# Probability of choosing option 1 on each trial (columns ppt1, par1, ppt2, par2) for parameters
# c(alpha, beta). Same utility as simulate_phase_decisions.
choice_prob_1 <- function(parms, trials){
  alpha <- as.numeric(parms[1])
  beta  <- as.numeric(parms[2])
  s1 <- as.numeric(trials[[1]]) / 10
  o1 <- as.numeric(trials[[2]]) / 10
  s2 <- as.numeric(trials[[3]]) / 10
  o2 <- as.numeric(trials[[4]]) / 10
  val1 <- alpha * s1 + beta * pmax(s1 - o1, 0)
  val2 <- alpha * s2 + beta * pmax(s2 - o2, 0)
  return(1 / (1 + exp(-(val1 - val2))))
}

# Matrix of choice probabilities (trials x partners), one column per pre-computed partner
partner_probabilities <- function(precan_df){
  trials   <- precan_df %>% dplyr::select(ppt1:par2)
  partners <- setdiff(colnames(precan_df), c("ppt1", "par1", "ppt2", "par2"))
  probs    <- sapply(partners, function(p) choice_prob_1(as.numeric(strsplit(p, " ")[[1]]), trials))
  colnames(probs) <- partners
  return(probs)
}

matching_partner_phase2 <- function(Phase1Data, data, shuffle = F, file_loc = F){

  if(file_loc == T){
    exampleData <- read.csv(Phase1Data)
  } else if(file_loc == F){
    exampleData <- Phase1Data
  }

    cat('NEWLINENEWLINE *** ESTIMATING PARTICIPANT PREFERENCES ***NEWLINENEWLINE')

  phase1ppt         <- fit_participant_pars_phase1(exampleData)
  phase1par         <- phase1ppt

    cat('NEWLINE PARTICIPANT PARAMETERS ARE',phase1par,'NEWLINE')
    cat('NEWLINE *** CREATING OPTIMAL PARTNER ***NEWLINE')

  partner_parms     <- gridsearch_for_partner_phase2(phase1par, data)
  partner_parms

    cat("NEWLINE PARTNER'S PARAMETERS ARE",partner_parms, "NEWLINE")
    cat('NEWLINE *** SIMULATING PARTNER DECISIONS ***NEWLINENEWLINE')

  partner_decisions <- simulate_phase_decisions(partner_parms, data)
  partici_decisions <- simulate_phase_decisions(phase1ppt, data)

    cat('NEWLINE Done NEWLINE')

  if(shuffle == T){
  set.seed(156)
  row <- sample(nrow(partner_decisions))
  partner_decisions <- partner_decisions[row,]
  partner_decisions
  }

  return(list(PPTp = phase1ppt,
              PARp = partner_parms,
              PPTd = partici_decisions,
              PARd = partner_decisions %>% rename(AcPar = 5)))

}

matching_partner_phase1 <- function(Phase1Data, data, file_loc = T, shuffle = T){

  if(file_loc == T){

  test_data_real <- read.csv(Phase1Data)

  test_data_phase1 <- test_data_real %>%
    as_tibble() %>%
    rename(ID = Participant.Public.ID
           ) %>%
    mutate(ID = as.character(ID), Phase = 1) %>%
    dplyr::select(ID, trial,
                  s1 = playerPoints_option1, o1 = partnerPoints_option1,
                  s2 = playerPoints_option2, o2 = partnerPoints_option2,
                  PPTANS = selectedOption_player, Phase) %>%
    filter(!is.na(trial)) %>%
    slice(1:36) %>%
    dplyr::select(ID, trial, s1:o2,PPTANS, Phase)
    } else { test_data_phase1 <- as.data.frame(Phase1Data) %>% rename(PPTANS = 7)}

    cat('NEWLINE *** CREATING OPTIMAL PARTNER ***NEWLINE')

  partner_parms     <- gridsearch_for_partner_phase1(test_data_phase1)
  partner_parms2    <- as.numeric(partner_parms[1:2])

    cat("NEWLINE PARTNER'S PARAMETERS ARE",partner_parms, "NEWLINE")
    cat('NEWLINE *** SIMULATING PARTNER DECISIONS ***NEWLINENEWLINE')

  partner_decisions <- simulate_phase_decisions(partner_parms2, data, phase = 2)
  partici_decisions <- test_data_phase1

    cat('NEWLINE Done NEWLINE')

  if(shuffle == T){
  set.seed(156)
  row <- sample(nrow(partner_decisions))
  partner_decisions <- partner_decisions[row,]
  partner_decisions
  }

  return(list(PARp = partner_parms,
              PPTd = partici_decisions,
              PARd = partner_decisions %>% rename(AcPar = 5)))

}

ABA_Phase1_Only <- function(parms, data, sim = 0){

  # Initialise

  res = 30; # resolution of belief grid
  T1  = length(data %>% filter(Phase == 1) %>% rownames());  # trials for phase 1

  #Phase 1
  alpha            = parms[1];
  beta             = parms[2];
  alpha_v          = parms[3];
  beta_v           = parms[4];

  # grid for a subjects beliefs over their preferences in phase 1
  #parameters space of alpha and beta
  grid <- matlab::meshgrid(seq(0, res, 0.125),seq(-res, res, 0.25));
  alpha_grid <- grid$x
  beta_grid  <- grid$y

  #generate standardised grid to form priors for preferences
  pabg <- dnorm(alpha_grid,alpha,alpha_v)*dnorm(beta_grid,beta,beta_v);
  pabg <- pabg / sum(as.vector(pabg));

  # initialised dummy values

  lik1        <- 0;   # likelihood for choices in phase 1
  prob1       <- rep(NA, T1)
  simA        <- rep(NA, T1)
  LL          <- 0

  # Phase 1 choices of the participant

    for (t in 1:T1){

    s1 = as.numeric(data[t, 3]/10);
    o1 = as.numeric(data[t, 4]/10);
    s2 = as.numeric(data[t, 5]/10);
    o2 = as.numeric(data[t, 6]/10);

    val1 = alpha_grid*s1 + beta_grid*max(s1-o1,0) ;
    val2 = alpha_grid*s2 + beta_grid*max(s2-o2,0) ;

    pchoose1=(1/(1+exp(-(val1 - val2)))); # probability of 1
    tmp_ppt=pchoose1 * pabg;
    subject_netp1 = sum(as.vector(tmp_ppt));
    simA[t] = sample(c(1,2),1, prob = c(subject_netp1, 1-subject_netp1));

      if (sim){
        actual_choice = simA[t];
      } else {
        actual_choice = data[t, 7];
      }

      if (actual_choice==1){
      lik1 = lik1 + log(subject_netp1); # log likelihood of 1
      prob1[t] = subject_netp1;
      } else {
      lik1 = lik1 + log(1-subject_netp1);
      prob1[t] = 1-subject_netp1;
      }

    }

    LL = lik1

      if(sim){
      return(list(Actions = simA, Prob1 = prob1, LL = LL))
      } else {
      return(LL)
      }

} # end of function

ABA_wrapper_Phase1_Only <- function(ParM, datAr, scbeta0=-1,details=0){

  parM <- as.vector(ParM) # in case it's inputted in another format
  parn <- length(parM)

  if ((scbeta0[1] < 0) && !is.na(scbeta0)){
    # i.e. a number, but not a valid scaled distr. param.,
    # which means 'use default, weak regularizing priors'
    scbeta0 <- matrix(c(1.05,1.05,0, 30,
                        1.05,1.05,-30, 30,
                        1.05,1.05,0.01, 10,
                        1.05,1.05,0.01, 10
    ),
    nrow=4, ncol=parn)

    if(details){
      colnames(scbeta0) <-   c('alphappt', 'betappt', 'alphasd', 'betasd')
      rownames(scbeta0) <-   c('ashape','bshape','min','max')
    }
  }

  # Cacl. the log prior for MAP purposes etc, all calc'd in short form:
  mSLPrior <- 0;
  if (length(scbeta0)>1){
    mSLPrior <- mSLPrior - sum(dbetasc( parM,
                                        scbeta0[1,1:parn],scbeta0[2,1:parn],
                                        scbeta0[3,1:parn],scbeta0[4,1:parn], log=TRUE));
  }

  if (!details){
    if (mSLPrior == Inf){  # If we are in an a priori prohibited parameter region
      # do not attempt to calculate the likelihood - it will be nonsense anyway.
      return(Inf);
    } else {
      return(mSLPrior - ABA_Phase1_Only(ParM,datAr,sim=0))
    }
  } else {
    res = list();
    res[[2]] <- scbeta0;
    res[[3]] <- ParM;        res[[4]] <- datAr;
    if (mSLPrior == Inf){
      res[[1]] <- Inf; res[[5]] <- NA;
    } else {
      res[[5]] <- ABA_Phase1_Only(ParM,datAr,sim=0);
      res[[1]] <- mSLPrior - res[[5]];
    }
    names(res) <- c('sLP','scbeta0','par','dat','sLL')
    return(res)
  }


} # end of function

fit_participant_pars_phase1 <- function(data){

    # Take phase 1 trials only
    Phase1Trials<- data %>% filter(Phase == 1)

    # Select some random starting pars
    rand_par0    <- rep(NA, 4)
    rand_par0[1] <- mysamp(1, 2, 4, 0, 30, 1000)
    rand_par0[2] <- mysamp(1, 0, 4, -30, 30, 1000)
    rand_par0[3] <- mysamp(1, 2, 4, 0, 10, 1000)
    rand_par0[4] <- mysamp(1, 2, 4, 0, 10, 1000)

    #SANNpar <- optim(rand_par0,
    #                 ABA_wrapper_Phase1_Only,
    #                 datAr = Phase1Trials,
    #                 scbeta0 = -1,
    #                 method = 'SANN',
    #                 control = list(maxit = 100, trace = 100, temp = 100, REPORT = T))

    #cat('NEWLINE SANN estimates are', SANNpar$par, 'NEWLINE')

    OPTIMpar<- optim(rand_par0, #SANNpar$par,
                     ABA_wrapper_Phase1_Only,
                     datAr = Phase1Trials,
                     scbeta0 = -1,
                     control = list(maxit = 500, trace = 10, REPORT = T))

    return(OPTIMpar$par)

}

gridsearch_for_partner_phase2 <- function(phase1par, data, cores = 4, res = 30, by = 1){

  alpha = c(0, 5, 10, 15, 20)
  beta = c(-30, -20, -10, 0, 10, 20, 30)
  #res = 30
  #by  = 1
  mat = matrix(NA, length(alpha), length(beta))
  cor = simulate_phase_decisions(phase1par, data) %>% rename(PPTANS = Ac)
  doParallel::registerDoParallel(cores = cores)

  for (i in 1:length(alpha)){
    beta_sweep <- foreach (j = 1:length(beta), .combine = rbind)%dopar%{

      test_run <- simulate_phase_decisions(c(alpha[i], beta[j]), data, phase = 2)
      check_cor<- cbind(cor, test_run[,5])
      check_cor %>%
        mutate(Same = ifelse(PPTANS == Ac, 1, 0)) %>%
        summarise(TotalCorrect = sum(Same)/54) %>%
        as.numeric()

    }

    mat[i,] <- as.numeric(beta_sweep)

  }

  series_par <- which.min(c(mat[1,1],mat[5,4], mat[1,7]))
  if(series_par == 1) {
    Partner = 'Prosocial'; beta = -20; alpha = 0
  }else if(series_par==2){
    Partner = 'Individualist'; beta = 0; alpha = 20
  }else{
    Partner ='Competitive'; beta = 20; alpha = 0}

  cat('NEWLINE PARTNER IS ',Partner,'NEWLINE')

  return(c(alpha, beta))
}

gridsearch_for_partner_phase1 <- function(phase1_data, cores = 4){

  alpha = c(0, 5, 10, 15, 20)
  beta = c(-30, -20, -10, 0, 10, 20, 30)
  mat = matrix(NA, length(alpha), length(beta))

  doParallel::registerDoParallel(cores = cores)

  for (i in 1:length(alpha)){
    beta_sweep <- foreach (j = 1:length(beta), .combine = rbind)%dopar%{

      test_run <- simulate_phase_decisions(c(alpha[i], beta[j]), phase1_data, phase = 1)
      check_cor<- cbind(phase1_data, test_run[,5])
      check_cor %>%
        mutate(Same = ifelse(PPTANS == Ac, 1, 0)) %>%
        summarise(TotalCorrect = sum(Same)/36) %>%
        as.numeric()

    }
    mat[i,] <- as.numeric(beta_sweep)

  }

  series_par <- which.min(c(mat[1,1],mat[5,4], mat[1,7]))
  if(series_par == 1) {Partner = 'Prosocial'; beta = -30; alpha = 0
  }else if(series_par==2){ Partner = 'Individualist' ; beta = 0; alpha = 30
  }else{Partner ='Competitive'; beta = 30; alpha = 0}

  cat('NEWLINE PARTNER IS ',Partner,'NEWLINE')
  return(c(alpha, beta, Partner))
}

simulate_phase_decisions <- function(parms, data, phase = 2){

  # Initialise

  res = 30; # resolution of belief grid
  T1  = length(data %>% filter(Phase == phase) %>% rownames());  # trials for phase 1

  # Use only the trials of the given phase
  data <- data %>% filter(Phase == phase)

  #Phase 1
  alpha            = as.numeric(parms[1])
  beta             = as.numeric(parms[2])

  # initialised dummy values
  decisions        <- data.frame(
    ppt1 = rep(NA, T1),
    par1 = rep(NA, T1),
    ppt2 = rep(NA, T1),
    par2 = rep(NA, T1),
    Ac   = rep(NA, T1)
  )

  if(length(parms) == 3){decisions$type = parms[3]}

  # Phase 1 choices of the participant

    for (t in 1:T1){

    s1 = as.numeric(data[t, 3]/10);
    o1 = as.numeric(data[t, 4]/10);
    s2 = as.numeric(data[t, 5]/10);
    o2 = as.numeric(data[t, 6]/10);

    decisions[t, 1] = s1*10
    decisions[t, 2] = o1*10
    decisions[t, 3] = s2*10
    decisions[t, 4] = o2*10

    val1 = alpha*s1 + beta*max(s1-o1,0) ;
    val2 = alpha*s2 + beta*max(s2-o2,0) ;

    pchoose1=(1/(1+exp(-(val1 - val2)))); # probability of 1
    simA = sample(c(1,2),1, prob = c(pchoose1, 1-pchoose1));

    decisions[t, 5] = simA;

    }

      return(decisions)


} # end of function

precan_partners <- function(data){

  # Partner grid: alpha 0-16 and beta -16 to 16 in steps of 1 (the original used steps of 2).
  # Pairs with alpha == beta or alpha == -beta are excluded, as in the original.
  limit             =  16
  alpha             =  seq(0, limit, 1)
  beta              =  seq(-limit, limit, 1)
  partner_types     =  apply(expand.grid(alpha, beta), 1, paste, collapse=" ")
  partner_exclude   =  rep(NA, limit)
  partner_exclude2  =  rep(NA, limit)
  for(i in 1:(limit+1)){partner_exclude[i] = paste(i-1, i-1, sep = ' ')}
  for(i in 1:(limit))  {partner_exclude2[i]= paste(i, -i, sep = ' ')}
  partner_types     =  setdiff(partner_types, c(partner_exclude, partner_exclude2))
  # One random run of each partner's choices on the stage two trials, in the order of
  # partner_types. Same result as simulating each partner with simulate_phase_decisions, without
  # rebuilding the data frame for every partner, which took several seconds with this grid.
  trials <- data %>% filter(Phase == 2)
  partner_choices_df <- data.frame(ppt1 = trials[, 3], par1 = trials[, 4], ppt2 = trials[, 5], par2 = trials[, 6])
  for (p in partner_types) {
    pchoose1 <- choice_prob_1(as.numeric(strsplit(p, " ")[[1]]), partner_choices_df[, 1:4])
    partner_choices_df[[p]] <- ifelse(runif(nrow(trials)) < pchoose1, 1, 2)
  }

  return(partner_choices_df)
}

set_up_beliefs  <- function(){

  grid <- matlab::meshgrid(seq(0, 30, 0.125),seq(-30, 30, 0.25));
  alpha_grid <- grid$x
  beta_grid  <- grid$y
  #generate standardised grid to form priors for preferences
  belief_grid <- dnorm(alpha_grid,15,10)*dnorm(beta_grid,0,10);
  belief_grid <- belief_grid / sum(as.vector(belief_grid));

  return(belief_grid)

}

incremental_fit <- function(belief_grid, data){

    #parameters space of alpha and beta
    grid <- matlab::meshgrid(seq(0, 30, 0.125),seq(-30, 30, 0.25));
    alpha_grid <- grid$x
    beta_grid  <- grid$y

    for (t in 1:length(data[,1])){

        s1 = as.numeric(data[t, 3]/10);
        o1 = as.numeric(data[t, 4]/10);
        s2 = as.numeric(data[t, 5]/10);
        o2 = as.numeric(data[t, 6]/10);

        val1 = alpha_grid*s1 + beta_grid*max(s1-o1,0) ;
        val2 = alpha_grid*s2 + beta_grid*max(s2-o2,0) ;

        subject_choice = data[t,7]

          if (subject_choice==1){
            pchoose2=(1./(1+exp(-(val1 - val2)))); # probability of 1
          } else {
            pchoose2=(1./(1+exp(-(val2 - val1)))); # probability of 2
          }

        belief_grid = pchoose2*belief_grid; # Bayes rule
        belief_grid = belief_grid / sum(as.vector(belief_grid)); #normalised distribution

    }

    return(belief_grid)

}

marginalise <- function(belief_grid){

  alpha_vec <- seq(0, 30, 0.125)
  beta_vec  <- seq(-30, 30, 0.25)

  alpha = colSums(belief_grid);
  beta  = rowSums(belief_grid);

  #find the indices of maximum likelihood after seeing the partner
  Ia            = which.max(alpha)
  Ib            = which.max(beta)
  mu_alphapar   = alpha_vec[Ia];
  mu_betapar    = beta_vec[Ib];

  return(c(mu_alphapar, mu_betapar))

}

# Utility -----------------------------------------------------------------

dbetasc <- function(x, shape1, shape2, lo=0, hi=1, ncp=0, log=FALSE){

  xtr <- (x-lo)/(hi-lo); # will work even if hi<lo
  if (log==FALSE) {
    return( dbeta( xtr, shape1, shape2, ncp, log)/abs(hi-lo) );
  }
  else {
    return( dbeta( xtr, shape1, shape2, ncp, log) - log(abs(hi-lo)) );
  }
}

mysamp <- function(n, m, s, lwr, upr, nnorm) {
  samp <- rnorm(nnorm, m, s)
  samp <- samp[samp >= lwr & samp <= upr]
  if (length(samp) >= n) {
    return(sample(samp, n))
  }
  stop(simpleError("Not enough values to sample from. Try increasing nnorm."))
}

# Wrapper function to load in existing variables and data
model_wrapper <- function(participant_responses, lower = 0.3, upper = 0.5) {
  return(
    matching_partner_incremental_fit(
        phase1data = participant_responses,
        precan_df,
        precan_probs,
        shuffle = T,
        file_loc = F,
        lower = lower,
        upper = upper)
  )
}

# Setup -----------------------------------------------------------------
full_data <- read.csv(text = paste0("${MODEL_DATA}")) %>% dplyr::select(-X)
precan_df <- precan_partners(full_data)
precan_probs <- partner_probabilities(precan_df)
`;

/**
 * Error from one step of setting up WebR or running the model
 */
export class ComputeError extends Error {
  /**
   * @param {string} step the step that failed, such as "installing the R packages"
   * @param {unknown} cause the error thrown by the step
   */
  constructor(step: string, cause: unknown) {
    super(`The partner model failed while ${step}: ${cause instanceof Error ? cause.message : String(cause)}`);
    this.name = "ComputeError";
  }
}

/**
 * Run one step, rejecting with a `ComputeError` if it fails or does not finish within `timeLimit`
 * @param {string} step description of the step, used in the error message
 * @param {number} timeLimit time limit in ms
 * @param {function(): Promise<T>} action the step
 * @return {Promise<T>} the result of the step
 */
const runStep = async <T>(step: string, timeLimit: number, action: () => Promise<T>): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(
      () => reject(new Error(`did not finish within ${Math.round(timeLimit / 1000)} seconds`)),
      timeLimit
    );
  });
  try {
    return await Promise.race([action(), timeout]);
  } catch (error) {
    throw new ComputeError(step, error);
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Run one synchronous step, throwing a `ComputeError` if it fails
 * @param {string} step description of the step, used in the error message
 * @param {function(): T} action the step
 * @return {T} the result of the step
 */
const runStepSync = <T>(step: string, action: () => T): T => {
  try {
    return action();
  } catch (error) {
    throw new ComputeError(step, error);
  }
};

/**
 * Check that a value is a finite number
 * @param {unknown} value the value
 * @return {boolean} true for a finite number
 */
const isFiniteNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/**
 * Runs the R model in the browser with WebR. The version of the R model is set by the constructor
 * options.
 */
class Compute {
  private webR: WebR;

  // Whether WebR and the R packages are loaded from the build, see `shouldUseOfflinePackages`
  private offline: boolean;

  // Promises of the first `setup` and `runModel` calls
  private setupResult?: Promise<number>;
  private modelResult?: Promise<ModelResult>;

  // Version of the R model
  public readonly model: MatchingModel;

  // Agreement window of the alternative model as proportions (0-1), or the error from checking it,
  // which `setup` reports. Neither is set for the original model.
  private agreement?: { lower: number; upper: number };
  private agreementError?: unknown;

  /**
   * Create the WebR instance. Without offline packages, WebR uses its default CDN and package
   * repository.
   * @param {ComputeOptions} options the version of the R model, "original" unless given, and the
   * agreement window of the alternative model. The window is resolved here. If it is invalid, the
   * error is kept and `setup` rejects with it.
   */
  constructor(options: ComputeOptions = {}) {
    this.model = options.model ?? "original";
    if (this.model === "alternative") {
      try {
        this.agreement = resolveAgreementWindow(options.agreementWindow ?? DEFAULT_AGREEMENT_WINDOW);
      } catch (error) {
        this.agreementError = error;
      }
    }
    this.offline = shouldUseOfflinePackages();
    this.webR = new WebR(
      this.offline
        ? {
            repoUrl: OFFLINE_REPOSITORY_URL,
            baseUrl: OFFLINE_BASE_URL,
          }
        : {}
    );
  }

  /**
   * Start WebR, install and check the R packages, and evaluate the model script. Only the first
   * call starts the setup; later calls return the same promise. Rejects before WebR starts if the
   * agreement window is invalid.
   * @return {Promise<number>} resolves with the setup duration in ms when the model is ready to run
   */
  public setup(): Promise<number> {
    if (!this.setupResult) this.setupResult = this.runSetup();
    return this.setupResult;
  }

  /**
   * Run the model on the participant's stage one choices, once WebR is set up. Only the first call
   * runs the model; later calls return the same promise and ignore `choices`.
   * @param {ModelInput[]} choices the participant's stage one choices
   * @return {Promise<ModelResult>} the parameters, the partner's choices, and the model duration in ms
   */
  public runModel(choices: ModelInput[]): Promise<ModelResult> {
    if (!this.modelResult) this.modelResult = this.evaluateModel(choices);
    return this.modelResult;
  }

  /**
   * The model version and agreement window, recorded with the model parameters
   * @return {{ model: MatchingModel, agreementLower: number, agreementUpper: number }} the agreement
   * bounds are in percent, and NaN for the original model or an invalid window
   */
  public get matching(): { model: MatchingModel; agreementLower: number; agreementUpper: number } {
    // Proportions such as 0.35 are not exact, so round to 0.1 percent
    const toPercent = (proportion?: number) => (proportion === undefined ? NaN : Math.round(proportion * 1000) / 10);
    return {
      model: this.model,
      agreementLower: toPercent(this.agreement?.lower),
      agreementUpper: toPercent(this.agreement?.upper),
    };
  }

  /**
   * Run the setup steps in order
   * @return {Promise<number>} the setup duration in ms
   */
  private async runSetup(): Promise<number> {
    // Check the agreement window before starting WebR
    if (this.agreementError !== undefined) {
      runStepSync("checking the agreement window", () => {
        throw this.agreementError;
      });
    }

    const startTime = performance.now();
    const timeLeft = () => SETUP_TIME_LIMIT - (performance.now() - startTime);

    consola.start(`Setting up WebR (${this.model} model) with ${this.offline ? "offline" : "online"} packages...`);
    await runStep("starting WebR", timeLeft(), () => this.webR.init());

    await runStep("installing the R packages", timeLeft(), () =>
      this.offline ? this.webR.evalRVoid(INSTALL_PACKAGES) : this.webR.installPackages(REQUIRED_PACKAGES)
    );

    // Installation only warns about a package it cannot install, so check that each one loads
    await runStep("checking the R packages", timeLeft(), async () => {
      for (const name of REQUIRED_PACKAGES) {
        if (!(await this.webR.evalRBoolean(`requireNamespace("${name}", quietly = TRUE)`))) {
          throw new Error(`R package '${name}' is not installed`);
        }
      }
    });

    // Both scripts define `model_wrapper`, so only the chosen one is evaluated
    const script = this.model === "alternative" ? FUNCTIONS_ALTERNATIVE : FUNCTIONS;
    await runStep("loading the model script", timeLeft(), () => this.webR.evalRVoid(script));

    const duration = performance.now() - startTime;
    consola.success(`WebR setup complete after ${Math.round(duration)}ms`);
    return duration;
  }

  /**
   * Wait for the setup, then run the model and check its result
   * @param {ModelInput[]} choices the participant's stage one choices
   * @return {Promise<ModelResult>} the parameters, the partner's choices, and the model duration in ms
   */
  private async evaluateModel(choices: ModelInput[]): Promise<ModelResult> {
    await this.setup();

    const startTime = performance.now();
    const { agreementLower, agreementUpper } = this.matching;
    consola.start(
      this.agreement
        ? `Running the alternative partner model (agreement ${agreementLower}-${agreementUpper}%)...`
        : "Running the partner model..."
    );
    const response = await runStep("running the model", MODEL_TIME_LIMIT, async () => {
      // The choices are passed as a JSON string bound to `choices` in the evaluation environment. The
      // alternative model also takes its agreement window, bound to `lower` and `upper`.
      const result = this.agreement
        ? await this.webR.evalR("model_wrapper(fromJSON(choices), lower, upper)", {
            env: { choices: JSON.stringify(choices), ...this.agreement },
          })
        : await this.webR.evalR("model_wrapper(fromJSON(choices))", {
            env: { choices: JSON.stringify(choices) },
          });
      try {
        return (await result.toJs()) as WebRDataJsNode;
      } finally {
        await this.webR.destroy(result);
      }
    });
    const parsed = runStepSync("reading the model result", () => this.parseResponse(response.values));

    const duration = performance.now() - startTime;
    consola.success(`Partner model complete after ${Math.round(duration)}ms`);
    return { ...parsed, duration };
  }

  /**
   * Convert the list returned by `model_wrapper` into a `ModelResponse`, checking every value
   * @param {any[]} data values of the R list: participant parameters, partner parameters, and partner
   * choices
   * @return {ModelResponse} the parameters and the partner's choice in each stage two trial
   */
  private parseResponse(data: any[]): ModelResponse {
    const participantParameters = data[0].values;

    // The partner parameters are the name of the selected partner's column, "<alpha> <beta>"
    const partnerParameters = data[1].values[0].split(" ").map((value: string) => parseFloat(value));

    // Data frame columns: ppt1, par1, ppt2, par2, Ac
    const columns = data[2].values;
    const partnerChoices: ModelResponse["partnerChoices"] = columns[0].values.map((_: number, index: number) => ({
      ppt1: columns[0].values[index],
      par1: columns[1].values[index],
      ppt2: columns[2].values[index],
      par2: columns[3].values[index],
      Ac: columns[4].values[index],
    }));

    if (participantParameters.length !== 2 || !participantParameters.every(isFiniteNumber)) {
      throw new Error(`invalid participant parameters: ${JSON.stringify(participantParameters)}`);
    }
    if (partnerParameters.length !== 2 || !partnerParameters.every(isFiniteNumber)) {
      throw new Error(`invalid partner parameters: ${JSON.stringify(data[1].values[0])}`);
    }
    if (partnerChoices.length === 0) {
      throw new Error("no partner choices");
    }
    partnerChoices.forEach((choice, index) => {
      const points = [choice.ppt1, choice.par1, choice.ppt2, choice.par2];
      if (!points.every(isFiniteNumber) || (choice.Ac !== 1 && choice.Ac !== 2)) {
        throw new Error(`invalid partner choice ${index + 1}: ${JSON.stringify(choice)}`);
      }
    });

    return { participantParameters, partnerParameters, partnerChoices };
  }
}

export default Compute;
