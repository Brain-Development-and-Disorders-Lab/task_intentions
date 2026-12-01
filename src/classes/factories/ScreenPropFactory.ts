/**
 * @file `ScreenPropFactory` class, which creates the props of the screen shown by a trial and
 * connects the screen to the trial's `Handler`.
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */
import type { Factory, IntentionsNode, ScreenProps } from "types";
import consola from "consola";
import { Configuration } from "src/configuration";
import Handler from "src/classes/Handler";

/**
 * Creates the props of the screen shown by a trial
 */
class ScreenPropFactory implements Factory {
  private trial: IntentionsNode;
  private handler: Handler;

  /**
   * Create a factory for one trial
   * @param {IntentionsNode} trial parameters of the trial
   * @param {Handler} handler handlers of the trial
   */
  constructor(trial: IntentionsNode, handler: Handler) {
    this.trial = trial;
    this.handler = handler;
  }

  /**
   * Create the props for the trial's screen. If `duration` is greater than 0, `View` calls
   * `callback` after `duration` ms; otherwise the screen ends the trial through its `handler`.
   * @return {ScreenProps} the screen props, timeout duration in ms, and timeout callback
   */
  public generate(): ScreenProps {
    const returned = {
      props: {},
      duration: 0,
      callback: () => {
        consola.debug(`No timeout callback defined`);
      },
    };

    switch (this.trial.display) {
      // Trials of the three stages, and their practice trials
      case "playerChoice":
      case "playerChoicePractice":
      case "playerGuess":
      case "playerGuessPractice":
      case "playerChoice2": {
        returned.props = {
          trial_number: this.trial.trial_number,
          display: this.trial.display,
          isPractice: this.trial.isPractice,
          spotlight: this.trial.spotlight,
          options: {
            one: {
              participant: this.trial.optionOneParticipant,
              partner: this.trial.optionOnePartner,
            },
            two: {
              participant: this.trial.optionTwoParticipant,
              partner: this.trial.optionTwoPartner,
            },
          },
          answer: this.trial.answer,
          handler: this.handler.option.bind(this.handler),
        };
        break;
      }

      case "loaded":
        if (this.trial.state === "social") {
          // Shows the participant's status until they press "Continue"
          returned.duration = 0;

          returned.props = {
            trial_number: this.trial.trial_number,
            display: this.trial.display,
            state: this.trial.state,
            handler: this.handler.callback.bind(this.handler),
          };
        } else {
          returned.duration = 2000;
          returned.callback = this.handler.callback.bind(this.handler);

          returned.props = {
            trial_number: this.trial.trial_number,
            display: this.trial.display,
            state: this.trial.state,
          };
        }
        break;

      case "statusPreview":
        returned.props = {
          trial_number: this.trial.trial_number,
          display: this.trial.display,
          nextPhase: this.trial.nextPhase,
          isPreviewPartnerHighStatus: this.trial.isPreviewPartnerHighStatus,
          handler: this.handler.callback.bind(this.handler),
        };
        break;

      case "loading":
        if (this.trial.state === "social") {
          // 2-5 s
          returned.duration = 1000 + (1 + Math.random() * 3) * 1000;
        } else if (!this.trial.runComputeSetup && !this.trial.runComputeOperation) {
          // 11-16 s
          returned.duration = 10000 + (1 + Math.random() * 5) * 1000;
        } else {
          // The 'Loading' screen ends the trial when the WebR setup or model run finishes
          returned.duration = 0;
        }
        returned.callback = this.handler.callback.bind(this.handler);

        returned.props = {
          trial_number: this.trial.trial_number,
          display: this.trial.display,
          state: this.trial.state || "default",
          runComputeSetup: this.trial.runComputeSetup,
          runComputeOperation: this.trial.runComputeOperation,
          handler: this.handler.loading.bind(this.handler),
        };
        break;

      case "selection":
        returned.props = {
          trial_number: this.trial.trial_number,
          display: this.trial.display,
          handler: this.handler.selection.bind(this.handler),
        };
        break;

      case "inference":
        returned.props = {
          trial_number: this.trial.trial_number,
          display: this.trial.display,
          handler: this.handler.inference.bind(this.handler),
        };
        break;

      case "agency":
        returned.props = {
          trial_number: this.trial.trial_number,
          display: this.trial.display,
          handler: this.handler.agency.bind(this.handler),
        };
        break;

      case "classification":
        returned.props = {
          trial_number: this.trial.trial_number,
          display: this.trial.display,
          handler: this.handler.classification.bind(this.handler),
        };
        break;

      case "status":
        returned.props = {
          trial_number: this.trial.trial_number,
          display: this.trial.display,
          handler: this.handler.status.bind(this.handler),
        };
        break;

      case "dass":
        returned.props = {
          trial_number: this.trial.trial_number,
          display: this.trial.display,
          version: Configuration.manipulations.useAdultQuestionnaires ? "adult" : "adolescent",
          handler: this.handler.dass.bind(this.handler),
        };
        break;

      case "screentime":
        returned.props = {
          trial_number: this.trial.trial_number,
          display: this.trial.display,
          handler: this.handler.screentime.bind(this.handler),
        };
        break;

      case "demographics":
        returned.props = {
          trial_number: this.trial.trial_number,
          display: this.trial.display,
          version: Configuration.manipulations.useAdultQuestionnaires ? "adult" : "adolescent",
          handler: this.handler.demographics.bind(this.handler),
        };
        break;

      case "summary":
        returned.props = {
          trial_number: this.trial.trial_number,
          display: this.trial.display,
          handler: this.handler.callback.bind(this.handler),
        };
        break;

      case "end":
        returned.duration = 5000;
        returned.callback = this.handler.callback.bind(this.handler);

        returned.props = {
          trial_number: this.trial.trial_number,
          display: this.trial.display,
        };
        break;

      case "waiting":
        returned.props = {
          trial_number: this.trial.trial_number,
          display: this.trial.display,
          mode: this.trial.mode,
          handler: this.handler.callback.bind(this.handler),
        };
        break;

      case "cyberball":
        returned.props = {
          trial_number: this.trial.trial_number,
          display: this.trial.display,
          isInclusive: this.trial.isInclusive,
          isCyberballPartnerHighStatus: this.trial.isCyberballPartnerHighStatus,
          probabilities: this.trial.probabilities,
          handler: this.handler.cyberball.bind(this.handler),
        };
        break;

      case "resources":
        returned.props = {
          trial_number: this.trial.trial_number,
          display: this.trial.display,
          handler: this.handler.callback.bind(this.handler),
        };
        break;

      // Unknown display: skip the trial
      default:
        consola.error(`Unknown trial stage '${this.trial.display}'`);
        this.handler.callback();
        break;
    }
    return returned;
  }
}

export default ScreenPropFactory;
