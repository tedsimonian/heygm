import {
  CLIENT_SETUP_NAMES,
  type ClientSetupState,
  clientSetupTitle,
  clientSetupWords,
  SETUP_BLOCKS,
  type SetupClient,
  setupBlocks,
  setupRuns,
} from "@shared/clientSetup";
import * as m from "@shared/i18n/messages.generated";
import { elapsedWords } from "@shared/studioTranscript";
import { Button, StatusDot } from "../design";
import { Blocks } from "../design/core/Blocks";
import "./connectChips.css";

/** How far an install is: its blocks, the step it is on and how long it has run. */
export function SetupProgress({ state }: { state: ClientSetupState }) {
  return (
    <div className="gm-setup-progress">
      <Blocks
        value={setupBlocks(state)}
        of={SETUP_BLOCKS}
        label={clientSetupTitle(state)}
        words={clientSetupWords(state)}
      />
      <div className="gm-setup-under">
        <span role="status">{clientSetupWords(state)}</span>
        <span aria-hidden="true">{elapsedWords(state.running)}</span>
      </div>
    </div>
  );
}

/**
 * An install as a row of the accounts list: its lamp and step, its bar while
 * it runs, and the one next step once it ends (docs/subscriptions-tab.md).
 */
export function InstallRow({
  state,
  signedIn,
  onSignIn,
  onAgain,
}: {
  state: ClientSetupState;
  /** An account already uses it, so nothing is left to do once it is there. */
  signedIn: boolean;
  onSignIn: (client: SetupClient) => void;
  onAgain: (client: SetupClient) => void;
}) {
  const name = CLIENT_SETUP_NAMES[state.client];
  const { step } = state;
  if (setupRuns(state))
    return (
      <div className="gm-setup-row" data-client-setup={step}>
        <b>{name}</b>
        <SetupProgress state={state} />
      </div>
    );
  const failed = step === "failed";
  return (
    <div className="gm-setup-row" data-client-setup={step}>
      <div className="gm-setup-said">
        <b>{name}</b>
        <span className="gm-setup-line">
          <StatusDot
            tone={failed ? "danger" : signedIn ? "ok" : "warn"}
            label={clientSetupTitle(state)}
            nativeTitle={false}
          />
          <span role="status">
            {!failed && signedIn ? m.accountsSetupInstalled() : clientSetupWords(state)}
          </span>
        </span>
      </div>
      {failed ? (
        <Button
          variant="secondary"
          data-install-client={state.client}
          onClick={() => onAgain(state.client)}
        >
          {m.settingsForgeTryAgain()}
        </Button>
      ) : (
        !signedIn && (
          <Button data-setup-sign-in={state.client} onClick={() => onSignIn(state.client)}>
            {m.settingsSubscriptionsSignIn()}
          </Button>
        )
      )}
    </div>
  );
}
