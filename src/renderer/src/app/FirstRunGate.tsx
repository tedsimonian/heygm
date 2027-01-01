import type { AccountView } from "@shared/accounts";
import {
  CLIENT_SETUP_NAMES,
  type ClientSetupState,
  clientSetupTitle,
  clientSetupWords,
  type SetupClient,
  setupBlocks,
  setupRuns,
} from "@shared/clientSetup";
import type { FreshCheck } from "@shared/firstRun";
import type { GmFace } from "@shared/gmFace";
import * as m from "@shared/i18n/messages.generated";
import type { AuthNotice, AuthPromptView, ProviderView } from "@shared/providers";
import { CLAUDE_PROVIDER_ID, catalogEntry } from "@shared/providers";
import { allowsOf, type RemoteAllows } from "@shared/remoteAccess";
import { remotePolicyLine } from "@shared/remoteAccessWords";
import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { InstallRow, SetupProgress } from "../accounts/ClientSetup";
import {
  AuthMethodChoice,
  asksFirst,
  connectMethods,
  ProviderChips,
  stepBack,
} from "../accounts/ConnectChips";
import { SignInStep } from "../accounts/SignInStep";
import {
  abandonAccountAdd,
  answeredSignInPrompt,
  lastSignInNotice,
  runAccountAdd,
  runningAdd,
  SignInNoAnswer,
  subscribeSignInFlight,
} from "../accounts/signInFlight";
import { codeRanOut } from "../accounts/signInFlow";
import { type ClientSetups, SETUP_PROVIDERS, useClientSetups } from "../accounts/useClientSetups";
import { holdFace } from "../character/heldFace";
import { Button } from "../design";
import { focusWithRing } from "../design/focus";
import { JoinAnotherMac } from "../devices/JoinAnotherMac";
import { SetUpThere } from "../devices/SetUpThere";
import { useFollowAdded } from "../devices/useFollowAdded";
import { isView, leftLine, updateThereWords, waitsForUpdate } from "../devices/viewWords";
import { useGamePath } from "../game/gamePathStore";
import { useCopied } from "../settings/DevicesLinks";
import { SettingError } from "../settings/settingRows";
import { useManagedPolicyRead } from "../settings/useManagedPolicy";
import {
  FRESH_CHECK_ACTION,
  FRESH_CHECK_PENDING,
  freshCheckFailure,
  freshCheckLine,
  freshCheckTitle,
  GATE_CHOICES,
  GATE_COMMANDS,
  GATE_STILL_NEEDS,
  GATE_TITLE,
  type GateChoice,
  gateBack,
  gateChoicesOpen,
  gateChoiceWords,
  gateHomeTitle,
  gateIntro,
  gateMoveLater,
  gateMovesLater,
  gateRecoveryTitle,
  gateRunLine,
  gateStaysOn,
  gateWhere,
  MAC_COMMAND,
} from "./firstRunGateWords";
import { useShellStore } from "./store";
import "./firstRunGate.css";

/**
 * The first-launch gate (captain decisions 2026-09-19; docs/first-launch.md).
 * While no model can answer the Firstmate, the null state carries one
 * caption under the character in the design system's reserved null-state
 * display type, and the same list of AIs Settings has, so
 * the sign-in happens right here; the input is disabled meanwhile. It is
 * derived from state, not a first-run flag: it returns if the last such
 * account is ever removed, and an account connected that cannot answer yet
 * shows in place of its row while the caption restates the one remaining
 * need. When the gate closes the caption dissolves over `--dur-slow`, and
 * the host commits approved Firstmate copy before publishing readiness.
 *
 * On the first mate's own computer the gate holds one step at a time with
 * one main button: set up Claude, or sign in to it where Claude Code is
 * already here. Use another AI opens the list of the others, and an install
 * takes the page with its bar until it is ready or stopped
 * (../accounts/useClientSetups.ts). Use another computer, in the corner,
 * asks where the first mate lives: three choices, This computer, Another
 * computer (set up there over SSH from here, or the commands that set it up
 * there, ending at Paste its link) and One already running (the chips that
 * join it, docs/view.md). An account connected that cannot answer yet opens
 * on the list, where it shows. After this app left a first mate, a line
 * says which. An organization's remote access policy leaves only the
 * choices its kinds allow, and its line stands in for whatever it took away
 * (docs/managed-policy.md, "Remote access by kind"). An app that controls
 * another computer shows that computer's gate with its list, and the first
 * mate there signs in from here (docs/view.md).
 *
 * When the gate is open only because the custom connection the Firstmate
 * was chosen on needs one fresh check (`FreshCheck`, saved checks an earlier
 * version made), the caption names that connection and the check runs right
 * here, ahead of the chips.
 */
export function FirstRunGate() {
  const firstRun = useShellStore((s) => s.firstRun);
  const ideaKept = useGamePath(
    ({ newGame }) => newGame.idea.text.trim() !== "" || newGame.files.length > 0,
  );
  const loadFirstRun = useShellStore((s) => s.loadFirstRun);
  const thisMac = useShellStore((s) => s.thisMac);
  const view = isView(thisMac);
  const left = thisMac?.role === "home" ? thisMac.left : null;
  const [joining, setJoining] = useState(false);
  // The step a press opened; none is the one the gate opens on.
  const [picked, setPicked] = useState<GateStep | null>(null);
  // Another computer's commands end at One already running's paste box, and its
  // setup, where HeyGM already runs there, at Join by its address.
  const [joinOpens, setJoinOpens] = useState<
    { opens: "paste" } | { opens: "address"; address: string } | null
  >(null);
  // Another computer: set up from here, or with commands; Set it up from here brings its address.
  const [byCommands, setByCommands] = useState(false);
  const [homeAddress, setHomeAddress] = useState<string | undefined>(undefined);
  const policyRead = useManagedPolicyRead();
  // Until the policy is read no choice shows, so none appears and goes. An
  // unreadable one limits nothing here: the shell still refuses each join.
  const policySettled = policyRead.policy !== null || policyRead.failed;
  const allows: RemoteAllows = policyRead.policy
    ? allowsOf(policyRead.policy.effective)
    : () => true;
  const choices = gateChoicesOpen(allows);
  const movesLater = gateMovesLater(allows);
  const runningOpen = choices.includes("running");
  const policyLine =
    policyRead.policy && (choices.length < GATE_CHOICES.length || !movesLater)
      ? remotePolicyLine(policyRead.policy.effective)
      : null;
  const pickedClosed = (picked === "another" || picked === "running") && !choices.includes(picked);
  useEffect(() => {
    if (!pickedClosed) return;
    // A policy that closes the opened choice while the gate is up goes back to the first step.
    setPicked(null);
    setJoinOpens(null);
    setByCommands(false);
    setHomeAddress(undefined);
    setJoining(false);
  }, [pickedClosed]);
  const open = firstRun?.gateOpen === true;
  // A first mate on an older version answers no check from here: the update line says so.
  const waits = waitsForUpdate(thisMac);
  const fresh = open && !waits ? firstRun?.freshCheck : undefined;
  // The caption stays mounted while it dissolves.
  const [shown, setShown] = useState(open);
  useEffect(() => {
    if (open) {
      setShown(true);
      return;
    }
    // A gate that comes back starts afresh.
    const id = window.setTimeout(() => {
      setShown(false);
      setPicked(null);
      setJoinOpens(null);
      setByCommands(false);
      setHomeAddress(undefined);
    }, 700);
    return () => window.clearTimeout(id);
  }, [open]);

  const [providers, setProviders] = useState<ProviderView[]>([]);
  const [accounts, setAccounts] = useState<AccountView[]>([]);
  const [busyProviderId, setBusyProviderId] = useState<string | null>(null);
  const [prompt, setPrompt] = useState<AuthPromptView | null>(null);
  const [notice, setNotice] = useState<AuthNotice | null>(null);
  const [error, setError] = useState<string | null>(null);
  // A sign-in that never sent its first step ends in words, with Try again.
  const [unanswered, setUnanswered] = useState<{
    provider: ProviderView;
    type: "oauth" | "api_key";
    host: string | undefined;
  } | null>(null);

  const refresh = useCallback(() => {
    void window.heygm.auth
      .providers()
      .then(setProviders)
      .catch(() => {});
    void window.heygm.accounts
      .list()
      .then(setAccounts)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!shown || waits) return;
    refresh();
    const offPrompt = window.heygm.auth.onPrompt(setPrompt);
    const offNotice = window.heygm.auth.onNotice((incoming) => setNotice(incoming));
    return () => {
      offPrompt();
      offNotice();
    };
  }, [shown, waits, refresh]);

  const [methodChoice, setMethodChoice] = useState<ProviderView | null>(null);
  const connect = (provider: ProviderView) => {
    const methods = connectMethods(provider);
    if (asksFirst(provider)) {
      setMethodChoice(provider);
      setError(null);
      return;
    }
    start(provider, methods[0] ?? "api_key");
  };
  // The person's own Cancel ends the sign-in quietly (INF-838); a code
  // step's Enterprise row starts it again on the chosen host.
  const cancelled = useRef(false);
  const restart = useRef<{ provider: ProviderView; host: string | undefined } | null>(null);
  const [expired, setExpired] = useState<ProviderView | null>(null);
  const [enterpriseHost, setEnterpriseHost] = useState<string | undefined>(undefined);
  const start = (provider: ProviderView, type: "oauth" | "api_key", host?: string) => {
    setMethodChoice(null);
    setExpired(null);
    setUnanswered(null);
    setBusyProviderId(provider.id);
    setError(null);
    setNotice(null);
    setEnterpriseHost(host);
    cancelled.current = false;
    void runAccountAdd(provider.id, () =>
      window.heygm.accounts.add(provider.id, type, host ? { enterpriseHost: host } : undefined),
    )
      .then(() => {
        // The sign-in finished in the browser: the window comes forward.
        void window.heygm.app.controlWindow("front").catch(() => {});
      })
      .catch((caught) => {
        if (cancelled.current) return;
        if (codeRanOut(lastSignInNotice(provider.id), Date.now())) setExpired(provider);
        else setError(caught instanceof Error ? caught.message : String(caught));
        if (caught instanceof SignInNoAnswer) setUnanswered({ provider, type, host });
      })
      .finally(() => {
        setBusyProviderId(null);
        setPrompt(null);
        setNotice(null);
        refresh();
        // The gate may have just closed: the store re-reads and the
        // caption dissolves; the quota snapshot that follows re-reads too.
        void loadFirstRun();
        void window.heygm.quota.refresh().catch(() => {});
        const next = restart.current;
        restart.current = null;
        if (next) start(next.provider, "oauth", next.host);
      });
  };
  const cancel = () => {
    cancelled.current = true;
    if (busyProviderId) abandonAccountAdd(busyProviderId);
    void window.heygm.auth.cancel().catch(() => {});
  };

  const setups = useClientSetups({ providers, off: !shown || waits, onInstalled: refresh });

  useEffect(() => {
    let sawFlight = false;
    const apply = () => {
      const running = runningAdd();
      if (running) {
        sawFlight = true;
        setBusyProviderId(running.providerId);
        if (running.notice) setNotice(running.notice);
        if (running.prompt) setPrompt(running.prompt);
        return;
      }
      if (!sawFlight) return;
      sawFlight = false;
      setBusyProviderId(null);
      setPrompt(null);
      setNotice(null);
    };
    apply();
    return subscribeSignInFlight(apply);
  }, []);

  // The connection's one fresh check: a failure takes the sentence's place
  // above the action, where the bounded band still shows it, and a passing
  // check re-reads the gate, which then dissolves.
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  // A failure belongs to the ask it answered; a gate that comes back asks afresh.
  const freshAccount = fresh?.accountId;
  useEffect(() => {
    if (!freshAccount) setCheckError(null);
  }, [freshAccount]);
  const checkAgain = (check: FreshCheck) => {
    setChecking(true);
    setCheckError(null);
    void window.heygm.accounts.custom
      .recheck(check.accountId)
      .then((view) => {
        const failed = view.models.find((model) => model.failure);
        if (failed?.failure) setCheckError(freshCheckFailure(failed.id, failed.failure));
      })
      .catch((caught) => {
        setCheckError(caught instanceof Error ? caught.message : String(caught));
      })
      .finally(() => {
        setChecking(false);
        void loadFirstRun();
      });
  };

  const answerPrompt = (value: string | null) => {
    if (!prompt) return;
    if (value === null) cancelled.current = true;
    void window.heygm.auth.replyPrompt(prompt.promptId, value);
    answeredSignInPrompt(prompt.promptId);
    setPrompt(null);
  };

  // While a sign-in is under way the band holds the display line and the
  // provider's own flow, nothing else: the caption's sentence and the row
  // return with the next choice. The band never reaches the input below.
  const connecting =
    methodChoice !== null ||
    busyProviderId !== null ||
    prompt !== null ||
    notice !== null ||
    expired !== null;
  const followStatus = useFollowAdded(
    open && !view && !connecting && runningOpen,
    firstRun?.untouched === true,
  );
  const connectingName =
    methodChoice?.name ??
    expired?.name ??
    providers.find((entry) => entry.id === busyProviderId)?.name ??
    null;
  const busyProvider = providers.find((entry) => entry.id === busyProviderId);
  // The first mate's own computer opens on one step; a view and a fresh check show the list.
  const asks = !view && !fresh;
  const recovery = accounts.length > 0;
  const step: GateStep | null = asks
    ? ((pickedClosed ? null : picked) ?? (recovery ? "list" : "start"))
    : null;
  const pick = (next: GateStep | null) => {
    setJoinOpens(null);
    setByCommands(false);
    setHomeAddress(undefined);
    setError(null);
    setPicked(next);
  };
  const signedIn = (client: SetupClient) =>
    accounts.some((account) => account.providerId === SETUP_PROVIDERS[client]);
  // An install takes the page until it is over and its next step pressed.
  const install =
    fresh || connecting || joining || picked !== null ? undefined : installShown(setups, signedIn);
  const claude = providers.find((entry) => entry.id === CLAUDE_PROVIDER_ID);
  const signInTo = (client: SetupClient) => {
    const provider = providers.find((entry) => entry.id === SETUP_PROVIDERS[client]);
    if (provider) connect(provider);
  };
  const setUp = (client: SetupClient) => {
    pick(null);
    setups.install(client);
  };
  const page = connecting ? "connecting" : install ? `install-${install.step}` : (step ?? "list");
  const blocks = install && setupRuns(install) ? setupBlocks(install) : undefined;
  useEffect(() => {
    if (!open || fresh) return;
    holdFace(
      blocks !== undefined
        ? { face: "work", dots: Math.max(0, blocks - 1) }
        : { face: GATE_FACES[page] ?? "listen" },
    );
    return () => holdFace(null);
  }, [open, fresh, page, blocks]);
  // The button that was pressed left with its step: the keyboard goes on at the next one's.
  const gateRef = useRef<HTMLDivElement>(null);
  const place = joining ? `${page}-open` : page;
  const placeNow = useRef(place);
  useEffect(() => {
    if (placeNow.current === place) return;
    placeNow.current = place;
    const now = document.activeElement;
    if (now && now !== document.body) return;
    const gate = gateRef.current;
    const next =
      gate?.querySelector<HTMLElement>(
        "[data-gate-main], .fm-gate-choice:not(:disabled), .fm-ai-row:not(:disabled)",
      ) ?? gate?.querySelector<HTMLElement>("button:not(:disabled)");
    next?.focus({ preventScroll: true });
  }, [place]);
  // Escape presses the shown step's own Back or Cancel (docs/keyboard.md).
  useEffect(() => {
    if (!open) return;
    const down = (event: KeyboardEvent) => {
      const gate = gateRef.current;
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing || !gate) return;
      const at = document.activeElement;
      if (at && at !== document.body && !gate.contains(at)) return;
      if (stepBack(gate)) event.preventDefault();
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [open]);
  if (!shown) return null;
  const leftNote = left && (
    <p className="fm-join-left" data-left-mac={left.reason}>
      {leftLine(left)}
    </p>
  );
  const anotherAi = (
    <Button variant="ghost" data-gate-another-ai="" onClick={() => pick("list")}>
      {m.shellGateAnotherAi()}
    </Button>
  );
  const back = (
    <Button
      variant="ghost"
      data-gate-back={step}
      data-step-back=""
      onClick={() => pick(backFrom(step))}
    >
      {gateBack()}
    </Button>
  );
  const title =
    connecting && connectingName
      ? m.accountsSignInTo({ provider: connectingName })
      : install
        ? clientSetupTitle(install)
        : fresh
          ? freshCheckTitle(fresh.label)
          : view
            ? GATE_TITLE()
            : step === "where"
              ? gateWhere()
              : step === "running"
                ? gateChoiceWords("running").name
                : recovery
                  ? gateRecoveryTitle()
                  : step === "list"
                    ? m.accountsListTitle()
                    : gateHomeTitle();
  return (
    <>
      {asks && !connecting && choices.length > 1 && policySettled && !placeStep(step) && (
        <div className="fm-gate-corner" data-open={open}>
          <Button variant="ghost" data-gate-where-open="" onClick={() => pick("where")}>
            {m.shellGateAnotherComputer()}
          </Button>
        </div>
      )}
      <div
        ref={gateRef}
        className="fm-gate"
        data-first-run-gate={open ? "open" : "closing"}
        data-open={open}
        data-gate-step={page}
        data-sign-in-step={
          methodChoice || notice || prompt || expired || step === "another" ? "" : undefined
        }
      >
        <div className="fm-gate-inner">
          {/* The commands route is a setup step, as a sign-in is: it takes the heading's room. */}
          {(step !== "another" || connecting) && (
            <p className="fm-gate-display" data-gate-title="" aria-live="polite">
              {title}
            </p>
          )}
          {!connecting && !install && ideaKept && (
            <p className="fm-gate-sub" data-idea-kept="">
              {m.gameIdeaKept()}
            </p>
          )}
          {!connecting && !install && view && !fresh && (
            <p className="fm-gate-sub" data-run-line="">
              {thisMac.needsUpdateThere ? updateThereWords(thisMac) : gateRunLine(thisMac.name)}
            </p>
          )}
          {!connecting && !joining && fresh && (
            <div className="fm-gate-check" data-fresh-check={fresh.accountId}>
              {checkError ? (
                <p role="alert" className="fm-gate-error" data-fresh-check-line="">
                  {checkError}
                </p>
              ) : (
                <p className="fm-gate-sub" data-fresh-check-line="">
                  {freshCheckLine(fresh)}
                </p>
              )}
              <Button
                variant="primary"
                pending={checking}
                pendingLabel={FRESH_CHECK_PENDING()}
                onClick={() => checkAgain(fresh)}
              >
                {FRESH_CHECK_ACTION()}
              </Button>
            </div>
          )}
          {install && (
            <InstallStep
              state={install}
              provider={
                providers.find((entry) => entry.id === SETUP_PROVIDERS[install.client])?.name ?? ""
              }
              onSignIn={() => signInTo(install.client)}
              onAgain={() => setUp(install.client)}
              other={anotherAi}
            />
          )}
          {!connecting && !install && step === "start" && (
            <StartStep
              claude={claude}
              read={providers.length > 0 && setups.read}
              missing={setups.missing.includes("claude")}
              wsl={setups.wsl}
              onSignIn={() => signInTo("claude")}
              onSetUp={() => setUp("claude")}
              onChoose={() => pick("list")}
              other={anotherAi}
            />
          )}
          {!connecting && !install && step === "list" && recovery && (
            <p className="fm-gate-sub" data-mac-choice="">
              {GATE_STILL_NEEDS()}
            </p>
          )}
          {!connecting && step === "where" && (
            <>
              <p className="fm-gate-sub" data-gate-later="">
                {movesLater ? gateMoveLater() : gateStaysOn()}
              </p>
              <GateChoices
                choices={choices}
                onPick={(choice) => pick(choice === "here" ? null : choice)}
              />
              {back}
            </>
          )}
          {!connecting && !install && (step === "start" || step === "where") && (
            <>
              {policySettled && policyLine && (
                <p className="fm-gate-later" data-gate-policy="">
                  {policyLine}
                </p>
              )}
              {leftNote}
            </>
          )}
          {!connecting &&
            !joining &&
            fresh &&
            setups.states
              .filter((state) => setupRuns(state) || state === installShown(setups, signedIn))
              .map((state) => (
                <InstallRow
                  key={state.client}
                  state={state}
                  signedIn={signedIn(state.client)}
                  onSignIn={signInTo}
                  onAgain={setups.install}
                />
              ))}
          {!connecting && !joining && !waits && !install && (step === null || step === "list") && (
            <ProviderChips
              providers={providers}
              accounts={accounts}
              busyProviderId={busyProviderId}
              onConnect={connect}
              setups={{ ...setups, install: setUp }}
              variant="stage"
            >
              {step === "list" && !recovery && back}
            </ProviderChips>
          )}
          {!connecting && step === "another" && byCommands && (
            <CommandsRoute
              onPaste={() => {
                setPicked("running");
                setJoinOpens({ opens: "paste" });
              }}
            />
          )}
          {!connecting && step === "another" && !byCommands && (
            <SetUpThere
              {...(homeAddress ? { address: homeAddress } : {})}
              onCommands={() => setByCommands(true)}
              onConnect={(address) => {
                setPicked("running");
                setJoinOpens({ opens: "address", address });
              }}
            />
          )}
          {/* A fresh check shows One already running's group unasked; the policy's line stands in for it. */}
          {!connecting && step === null && !view && !runningOpen && policyLine && (
            <p className="fm-gate-later" data-gate-policy="">
              {policyLine}
            </p>
          )}
          {!connecting &&
            (step === "running" || (step === null && !view && policySettled && runningOpen)) && (
              <JoinAnotherMac
                followStatus={followStatus}
                cards={step === "running"}
                key={joinOpens?.opens ?? "chips"}
                {...(joinOpens ?? {})}
                {...(step === "running"
                  ? {
                      onSetUpFrom: (address: string) => {
                        setPicked("another");
                        setJoinOpens(null);
                        setByCommands(false);
                        setHomeAddress(address);
                        setJoining(false);
                      },
                    }
                  : {})}
                onOpenChange={setJoining}
                note={step === null ? leftNote : undefined}
              />
            )}
          {!connecting && !joining && (step === "another" || step === "running") && back}
          {connecting && connectingName && !methodChoice && !prompt && !notice && !expired && (
            <>
              <p className="fm-gate-sub" data-connecting={connectingName}>
                {m.shellGateConnecting({ name: connectingName })}
              </p>
              <Button
                variant="ghost"
                size="sm"
                data-connecting-cancel=""
                data-step-back=""
                onClick={cancel}
              >
                {m.accountsConnectCancel()}
              </Button>
            </>
          )}
          {error && (
            <p role="alert" className="fm-gate-error">
              {error}
            </p>
          )}
          {error && unanswered && !connecting && (
            <Button
              variant="secondary"
              size="sm"
              data-gate-try-again={unanswered.provider.id}
              onClick={() => start(unanswered.provider, unanswered.type, unanswered.host)}
            >
              {m.settingsForgeTryAgain()}
            </Button>
          )}
          {methodChoice && (
            <AuthMethodChoice
              framed
              provider={methodChoice}
              onPick={(type) => start(methodChoice, type)}
              onCancel={() => setMethodChoice(null)}
            />
          )}
          {(notice || prompt) && (
            <SignInStep
              framed
              flow={{
                key: `${prompt?.providerId ?? notice?.providerId}:${prompt?.promptId ?? ""}`,
                providerId: prompt?.providerId ?? notice?.providerId ?? "",
                ...(notice ? { notice } : {}),
                ...(prompt ? { prompt } : {}),
              }}
              providerName={busyProvider?.name ?? ""}
              onAnswer={answerPrompt}
              onCancel={() => (prompt ? answerPrompt(null) : cancel())}
              {...(busyProvider && catalogEntry(busyProvider.id)?.codeSignIn?.enterprise
                ? {
                    enterprise: {
                      ...(enterpriseHost ? { host: enterpriseHost } : {}),
                      onUse: (host: string | null) => {
                        restart.current = { provider: busyProvider, host: host ?? undefined };
                        cancel();
                      },
                    },
                  }
                : {})}
            />
          )}
          {expired && !notice && !prompt && (
            <SignInStep
              framed
              flow={{
                key: `${expired.id}:ended`,
                providerId: expired.id,
                ended: { outcome: "failed", expired: true },
              }}
              providerName={expired.name}
              onAnswer={() => {}}
              onCancel={() => setExpired(null)}
              onNewCode={() => start(expired, "oauth", enterpriseHost)}
              onClose={() => setExpired(null)}
            />
          )}
        </div>
      </div>
    </>
  );
}

/** The gate's steps on the first mate's own computer: its first page, the AIs, and where the GM lives. */
type GateStep = "start" | "list" | "where" | "another" | "running";

const placeStep = (step: GateStep | null) =>
  step === "where" || step === "another" || step === "running";

/** Back goes to the question it came from, then to the gate's first page. */
const backFrom = (step: GateStep | null): GateStep | null =>
  step === "another" || step === "running" ? "where" : null;

/** The GM's face on each page; any other waits for the person. */
const GATE_FACES: Partial<Record<string, GmFace>> = {
  start: "hello",
  "install-ready": "star",
  "install-failed": "oops",
};

/** The install the page shows: the one that runs, else one whose end asks something. */
function installShown(
  setups: ClientSetups,
  signedIn: (client: SetupClient) => boolean,
): ClientSetupState | undefined {
  const running = setups.states.find(setupRuns);
  if (running) return running;
  if (setups.installing) return { client: setups.installing, step: "working", running: 0 };
  const asks = setups.states.filter(({ client, step }) =>
    step === "failed"
      ? setups.missing.includes(client)
      : // Codex signs in without its client, so only whoever watched it install hears of it.
        !signedIn(client) && (client === "claude" || setups.watched === client),
  );
  return asks.find(({ client }) => client === setups.watched) ?? asks[0];
}

/** The first page: Claude, by the one step it still needs here, or another AI. */
function StartStep({
  claude,
  read,
  missing,
  wsl,
  onSignIn,
  onSetUp,
  onChoose,
  other,
}: {
  claude: ProviderView | undefined;
  /** What this computer has is known, so the button can say what it does. */
  read: boolean;
  missing: boolean;
  wsl: boolean;
  onSignIn: () => void;
  onSetUp: () => void;
  onChoose: () => void;
  other: React.ReactNode;
}) {
  const here = (claude?.authTypes.length ?? 0) > 0;
  const main = here
    ? { does: "sign-in", words: m.accountsSignInTo({ provider: claude?.name ?? "" }), go: onSignIn }
    : missing
      ? { does: "set-up", words: m.shellGateSetUp({ provider: claude?.name ?? "" }), go: onSetUp }
      : { does: "choose", words: m.shellGateChooseAi(), go: onChoose };
  return (
    <>
      <p className="fm-gate-sub" data-mac-choice="" data-connect-wsl={wsl || undefined}>
        {here
          ? m.shellGateFoundClient({ client: CLIENT_SETUP_NAMES.claude })
          : wsl
            ? m.accountsClaudeInWsl()
            : gateIntro()}
      </p>
      <div className="fm-gate-acts">
        <Button
          size="lg"
          data-gate-main={main.does}
          style={here || read ? undefined : { visibility: "hidden" }}
          onClick={main.go}
        >
          {main.words}
        </Button>
        {main.does !== "choose" && other}
      </div>
    </>
  );
}

/** An install's page: its bar while it runs, then the one next step. */
function InstallStep({
  state,
  provider,
  onSignIn,
  onAgain,
  other,
}: {
  state: ClientSetupState;
  /** The AI the client runs, by name. */
  provider: string;
  onSignIn: () => void;
  onAgain: () => void;
  other: React.ReactNode;
}) {
  if (setupRuns(state))
    return (
      <div className="fm-gate-install" data-client-setup={state.step}>
        <SetupProgress state={state} />
        <p className="fm-gate-sub" data-mac-choice="">
          {m.shellGateInstallAside()}
        </p>
        {other}
      </div>
    );
  const failed = state.step === "failed";
  return (
    <div className="fm-gate-install" data-client-setup={state.step}>
      <p className="fm-gate-sub" data-mac-choice="" role="status">
        {failed ? clientSetupWords(state) : m.shellGateLastStep({ provider })}
      </p>
      <div className="fm-gate-acts">
        {failed ? (
          <Button size="lg" data-gate-main="again" onClick={onAgain}>
            {m.settingsForgeTryAgain()}
          </Button>
        ) : (
          <Button size="lg" data-gate-main="sign-in" onClick={onSignIn}>
            {m.settingsSubscriptionsSignIn()}
          </Button>
        )}
        {failed && other}
      </div>
    </div>
  );
}

/**
 * The choices of where the first mate lives (captain's approval of
 * INF-6207), those the organization's policy leaves open: equal cards one
 * under the other, each a button saying what happens before it is pressed. Tab reaches
 * each, the arrow keys move between them, and Enter or Space opens one.
 */
function GateChoices({
  choices,
  onPick,
}: {
  choices: readonly GateChoice[];
  onPick: (choice: GateChoice) => void;
}) {
  const row = useRef<HTMLDivElement>(null);
  const move = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const rtl = row.current ? getComputedStyle(row.current).direction === "rtl" : false;
    const step =
      event.key === "ArrowDown" || event.key === (rtl ? "ArrowLeft" : "ArrowRight")
        ? 1
        : event.key === "ArrowUp" || event.key === (rtl ? "ArrowRight" : "ArrowLeft")
          ? -1
          : 0;
    if (step === 0 || !row.current) return;
    const cards = [...row.current.querySelectorAll<HTMLButtonElement>("[data-gate-choice]")];
    const at = cards.indexOf(document.activeElement as HTMLButtonElement);
    const next = cards[(at + step + cards.length) % cards.length];
    if (!next) return;
    event.preventDefault();
    focusWithRing(next);
  };
  return (
    <div ref={row} className="fm-gate-choices" data-gate-choices="">
      {choices.map((choice) => {
        const words = gateChoiceWords(choice);
        return (
          <button
            key={choice}
            type="button"
            className="fm-gate-choice"
            data-gate-choice={choice}
            onClick={() => onPick(choice)}
            onKeyDown={move}
          >
            <span className="fm-gate-choice-name">{words.name}</span>
            <span className="fm-gate-choice-line">{words.line}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Another computer, by commands (docs/run.md): install HeyGM there,
 * start it at boot, make a link, and paste that link in One already
 * running's paste box, which the last step opens.
 */
function CommandsRoute({ onPaste }: { onPaste: () => void }) {
  return (
    <div className="fm-connect-aside-frame fm-join-aside fm-gate-commands" data-gate-commands="">
      <p className="fm-join-head">{m.shellGateCommandsHead()}</p>
      <ol className="fm-gate-steps">
        <li>{m.shellGateCommandsInstall()}</li>
        <li>
          <span>{m.shellGateCommandsStart()}</span>
          <CommandLine text={GATE_COMMANDS.start} name="start" />
        </li>
        <li>
          <span>{m.shellGateCommandsLink()}</span>
          <CommandLine text={GATE_COMMANDS.link} name="link" />
        </li>
        <li>
          <span>{m.shellGateCommandsPaste()}</span>
          <Button variant="primary" size="sm" data-gate-paste="" onClick={onPaste}>
            {m.devicesJoinPasteChip()}
          </Button>
        </li>
      </ol>
      <p className="fm-join-sub fm-gate-mac">{m.shellGateCommandsMac({ path: MAC_COMMAND })}</p>
    </div>
  );
}

/** One command to run on the other computer, with its own Copy. */
function CommandLine({ text, name }: { text: string; name: string }) {
  const [copied, copy] = useCopied();
  return (
    <>
      <div className="fm-join-copy" data-gate-command={name}>
        <code className="fm-devices-link">{text}</code>
        <Button variant="secondary" size="sm" type="button" onClick={() => void copy(text)}>
          {copied === "copied" ? m.settingsDevicesCopied() : m.devicesJoinSetUpCopy()}
        </Button>
      </div>
      {copied === "failed" && <SettingError error={m.devicesJoinSetUpCopyFailed()} />}
    </>
  );
}
