import type { AccountView } from "@shared/accounts";
import {
  ANTIGRAVITY_PROVIDER_ID,
  ANTIGRAVITY_SIGN_IN_WORDS,
  antigravityMissingText,
} from "@shared/antigravity";
import { CLIENT_SETUP_NAMES, type SetupClient } from "@shared/clientSetup";
import * as m from "@shared/i18n/messages.generated";
import type { AuthPromptView, ProviderView, SignInWarning } from "@shared/providers";
import {
  API_KEY_LABEL,
  CLAUDE_PROVIDER_ID,
  CODEX_PROVIDER_ID,
  catalogEntry,
  catalogServesRole,
  providerSignInNote,
} from "@shared/providers";
import type React from "react";
import { Fragment, useId, useState } from "react";
import { Button, Input } from "../design";
import { useRestLabel } from "../design/core/restLabel";
import { useFirstMatePlace } from "../devices/useFirstMatePlace";
import { CustomApiDialog, CustomApiForm } from "./CustomApiForm";
import { type ClientSetups, installerFor } from "./useClientSetups";
import "./connectChips.css";

/**
 * The list of AIs to connect and the sign-in aside, shared by the
 * first-launch gate on the stage and Settings' Add an AI (design skill
 * `components/core/ConnectChips`). One row each: the four most people have,
 * then the rest behind Show more, where one whose accounts can only run
 * crew says so on its row, derived from the catalog's roles. A row signs
 * in, or first installs the program its AI needs. Sign-in is the provider's
 * own flow (a browser bounce, a device code, a pasted key), rendered by the
 * same aside wherever the list sits; nothing here names the machinery.
 */

/**
 * A connected account on the stage, in its chip's place: why it cannot
 * answer yet (or that it is connected) shows on rest, the pointer's or the
 * keyboard's focus, so it is a Tab stop of its own, and its accessible
 * description carries the same sentence (docs/keyboard.md, "Facts shown on
 * rest").
 */
function ConnectedAccount({
  providerId,
  why,
  unavailable,
  children,
}: {
  providerId: string;
  why: string;
  unavailable: boolean;
  children: React.ReactNode;
}) {
  const rest = useRestLabel(why, { fact: true });
  return (
    <span
      className="fm-connect-account"
      data-connect-account={providerId}
      data-unavailable={unavailable ? "true" : undefined}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: a fact shown on rest is a stop of its own, so the keyboard reads it as the pointer does
      tabIndex={0}
      aria-description={why}
      {...rest}
    >
      {children}
    </span>
  );
}

/**
 * A provider's chip. One that cannot be pressed for a reason (nothing on
 * this computer runs it, or Claude already uses this computer's login)
 * stays a Tab stop, marked off rather than disabled, so the keyboard reaches
 * the reason: it shows on rest, the pointer's or the keyboard's focus, and
 * rides the chip's accessible description (docs/keyboard.md, "Facts shown
 * on rest"). A press there does nothing.
 */
function ProviderChip({
  providerId,
  name,
  reason,
  installs,
  installsWords,
  busy,
  onConnect,
  children,
}: {
  providerId: string;
  name: string;
  /** The program a press installs first; absent while the press connects. */
  installs: SetupClient | undefined;
  /** The words that say so, for whoever hears the row: its name covers what it draws. */
  installsWords: string | undefined;
  /** Why the chip cannot be pressed; absent while it can. */
  reason: string | undefined;
  busy: boolean;
  onConnect: () => void;
  children: React.ReactNode;
}) {
  const rest = useRestLabel(reason, { fact: true });
  return (
    <button
      type="button"
      className="fm-ai-row"
      data-connect-provider={providerId}
      data-install-client={installs}
      aria-label={name}
      title={reason === undefined ? name : undefined}
      aria-description={reason !== undefined && reason !== name ? reason : installsWords}
      aria-disabled={reason !== undefined ? "true" : undefined}
      disabled={busy}
      {...rest}
      onClick={() => {
        if (reason === undefined) onConnect();
      }}
    >
      {children}
    </button>
  );
}

/**
 * The providers whose program keeps one login for the whole computer on older
 * work computers built before each account kept a folder of its own
 * (`docs/claude-client.md`, `docs/antigravity-client.md`).
 */
const ONE_LOGIN_PROVIDERS = new Set([CLAUDE_PROVIDER_ID, ANTIGRAVITY_PROVIDER_ID]);

export type ProviderGroups = { firstmate: ProviderView[]; crew: ProviderView[] };

export function groupProviders(providers: readonly ProviderView[]): ProviderGroups {
  const groups: ProviderGroups = { firstmate: [], crew: [] };
  for (const provider of providers) {
    const serves = catalogServesRole(provider.id, "firstmate");
    (serves ? groups.firstmate : groups.crew).push(provider);
  }
  return groups;
}

export type ProviderChipsProps = {
  providers: readonly ProviderView[];
  /** The accounts already connected; a provider with one reads differently. */
  accounts: readonly AccountView[];
  /** The provider whose sign-in is in flight, if any. */
  busyProviderId: string | null;
  /** Stops provider sign-in starts only; custom connection management stays available. */
  signInOff?: string;
  onConnect: (provider: ProviderView) => void;
  /**
   * `foot`: the Intelligence tab's row, where accounts are listed above and
   * a connected provider's chip offers another account. `stage`: the
   * first-launch gate, where a connected account - one that cannot answer
   * yet, or the gate would be down - shows in place of its chip, since
   * nothing else on the stage lists it.
   */
  variant: "foot" | "stage";
  /**
   * Where the accounts sign in: this Mac, or a computer that runs work,
   * which says Claude's words about that computer (docs/helper.md, "Its own
   * sign-ins"). A computer's Custom API chip is `custom`, drawn by its group.
   */
  place?: "here" | "there";
  placeName?: string;
  /** Installing what an AI needs first, where this list can (./useClientSetups.ts). */
  setups?: ClientSetups;
  /** A provider to show even while it waits behind Show more. */
  show?: string | undefined;
  /** A button of its place, such as Back, in front of Show more. */
  children?: React.ReactNode;
  /**
   * A computer's Custom API chip. `onOpen` absent keeps it disabled, with
   * `note` (an older Firstmate there).
   */
  custom?: { onOpen?: () => void; note?: string };
};

/** The AIs a list opens with, in order; the rest wait behind Show more. */
const FIRST_AIS: readonly string[] = [
  CLAUDE_PROVIDER_ID,
  CODEX_PROVIDER_ID,
  "xai",
  "github-copilot",
];
/** A list this short shows whole: Show more would save nothing. */
const WHOLE_LIST = FIRST_AIS.length + 1;

/** The AIs to choose from (design skill `components/core/ConnectChips`), one row each. */
export function ProviderChips({
  providers,
  accounts,
  busyProviderId,
  signInOff,
  onConnect,
  variant,
  place = "here",
  placeName,
  setups,
  custom,
  show,
  children,
}: ProviderChipsProps) {
  const [customOpen, setCustomOpen] = useState(false);
  const [more, setMore] = useState(false);
  const missing = setups?.missing ?? [];
  const installing = setups?.installing;
  const home = useFirstMatePlace();
  const groups = groupProviders(providers);
  const connected = new Map<string, AccountView>();
  for (const account of accounts) {
    if (!connected.has(account.providerId)) connected.set(account.providerId, account);
  }
  // The program an account that is there still needs: a row under the account.
  const installRow = (client: SetupClient) => (
    <button
      type="button"
      className="fm-ai-row"
      data-install-client={client}
      disabled={!!installing}
      onClick={() => setups?.install(client)}
    >
      <b>{client === "claude" ? m.accountsInstallClaude() : m.accountsInstallCodex()}</b>
    </button>
  );
  const chip = (provider: ProviderView) => {
    const client = installerFor(provider);
    const setupClient = client && !signInOff && missing.includes(client) ? client : undefined;
    const busy = busyProviderId === provider.id;
    const account = connected.get(provider.id);
    // No way in, and the backend said why (a client the person installs,
    // F14): a chip stays, disabled, with its words.
    const unavailable = provider.authTypes.length === 0 ? provider.unavailable : undefined;
    if (variant === "stage" && account) {
      // An account on the stage while the gate is up says why it cannot
      // answer yet, when it knows: nothing to run it on this Mac, or a
      // login not signed in.
      const note =
        unavailable?.note ?? (account.connected ? undefined : m.accountsConnectNotSignedIn());
      const why =
        account.detail ??
        unavailable?.detail ??
        (account.connected
          ? undefined
          : m.accountsConnectNotSignedInYet({ provider: provider.name, here: home.this }));
      const shown = (
        <ConnectedAccount
          key={provider.id}
          providerId={provider.id}
          why={why ?? m.accountsConnectConnected({ provider: provider.name })}
          unavailable={Boolean(note)}
        >
          <span className="fm-connect-account-dot" aria-hidden="true" />
          <b>{provider.name}</b>
          <span>{account.label}</span>
          {note && <span className="fm-connect-chip-note">{note}</span>}
        </ConnectedAccount>
      );
      return setupClient === "claude" ? (
        <Fragment key={provider.id}>
          {shown}
          {installRow(setupClient)}
        </Fragment>
      ) : (
        shown
      );
    }
    // Each Claude and Antigravity account here, and on a newer work computer,
    // keeps its login in a folder of its own (`docs/claude-client.md`,
    // `docs/antigravity-client.md`); a newer work computer names which login
    // each row uses (`claudeLogin` / `antigravityLogin`), and an older one
    // never does, so its rows tell them apart.
    // A provider kept to one account on its program's own sign-in
    // (`ProviderView.oneAccount`, Antigravity on agy's sign-in) adds no
    // second, here or there.
    const oneTaken = provider.oneAccount === true && account !== undefined;
    const loginTaken =
      oneTaken ||
      (ONE_LOGIN_PROVIDERS.has(provider.id) &&
        account !== undefined &&
        place === "there" &&
        (provider.id === CLAUDE_PROVIDER_ID
          ? !accounts.some(
              (row) => row.providerId === CLAUDE_PROVIDER_ID && row.claudeLogin !== undefined,
            )
          : !accounts.some(
              (row) =>
                row.providerId === ANTIGRAVITY_PROVIDER_ID && row.antigravityLogin !== undefined,
            )));
    // There, Claude's chip says in place why it is off; its rest label names
    // the account the sign-in holds and how to change it, since signing in to
    // another account in a terminal there is the one way to another Claude
    // account and the row follows it (docs/quota.md, "A changed login").
    // Neither names the client behind Claude (tests/e2e/phase5-quota.spec.ts).
    const claudeTaken = loginTaken && provider.id === CLAUDE_PROVIDER_ID;
    const note = setupClient
      ? undefined
      : unavailable && provider.id === CLAUDE_PROVIDER_ID && place === "there"
        ? CONNECT_CHIP_NOTES.installClaudeThere
        : (unavailable?.note ?? (claudeTaken ? m.accountsConnectClaudeSignInNote() : undefined));
    const name = oneTaken
      ? m.accountsConnectAntigravityAgySignIn({
          here: place === "there" && placeName ? placeName : home.this,
        })
      : loginTaken
        ? provider.id === ANTIGRAVITY_PROVIDER_ID
          ? m.accountsConnectAntigravityLoginThere()
          : m.accountsConnectClaudeLoginThere()
        : account
          ? m.accountsConnectAddAnother({ provider: provider.name })
          : m.accountsConnectProvider({ provider: provider.name });
    // Why the chip cannot be pressed: what the backend said (F14), or the
    // login Claude already uses; a provider with no way in and no word why
    // says that it cannot be added.
    const claudeRest =
      claudeTaken && account && !account.access
        ? m.accountsConnectClaudeSignInRestThere({ account: account.label })
        : undefined;
    // A provider off for now keeps the computer's own words: there is
    // nothing to install.
    const reason =
      provider.authTypes.length === 0
        ? unavailable &&
          !unavailable.comingSoon &&
          provider.id === ANTIGRAVITY_PROVIDER_ID &&
          placeName
          ? antigravityMissingText(placeName, unavailable.appFound === true)
          : (unavailable?.detail ?? name)
        : loginTaken
          ? (claudeRest ?? name)
          : undefined;
    // Claude runs only through its own client, so its row installs that first.
    // Codex signs in without one, so its client waits behind Show more.
    const installs = setupClient === "claude" ? setupClient : undefined;
    const installsWords = installs
      ? m.accountsListInstalls({ client: CLIENT_SETUP_NAMES[installs] })
      : undefined;
    const small = busy
      ? m.accountsConnectConnecting()
      : installsWords !== undefined
        ? installsWords
        : (note ??
          providerSignInNote(provider) ??
          (account
            ? reason
              ? undefined
              : m.accountsListAnother()
            : catalogServesRole(provider.id, "firstmate")
              ? undefined
              : m.accountsConnectCrewOnly()));
    const row = (
      <ProviderChip
        key={provider.id}
        providerId={provider.id}
        name={name}
        reason={signInOff ?? (installs ? undefined : reason)}
        installs={installs}
        installsWords={installsWords}
        busy={busy || (installs !== undefined && installing !== undefined)}
        onConnect={() => (installs ? setups?.install(installs) : onConnect(provider))}
      >
        <b>{provider.name}</b>
        {small && <span className="fm-connect-chip-note">{small}</span>}
      </ProviderChip>
    );
    const install = installs ? undefined : unavailable?.link;
    if (!install) return row;
    // Where to install what is missing sits under the row, never inside
    // it: the row is a button, and a link inside a button is never reached.
    return (
      <div key={provider.id} className="fm-ai-with-link">
        {row}
        <a
          href={install.url}
          className="fm-connect-chip-link"
          data-connect-install={provider.id}
          onClick={(event) => {
            event.preventDefault();
            void window.heygm.app.openExternal(install.url).catch(() => {});
          }}
        >
          {install.label}
        </a>
      </div>
    );
  };
  // An account on the stage, an AI at work and one a card asked for always show.
  const forward = (provider: ProviderView) =>
    FIRST_AIS.includes(provider.id) ||
    busyProviderId === provider.id ||
    show === provider.id ||
    (variant === "stage" && connected.has(provider.id));
  const rank = (provider: ProviderView) => {
    const at = FIRST_AIS.indexOf(provider.id);
    return at < 0 ? FIRST_AIS.length : at;
  };
  const customRow = place === "here" || (place === "there" && custom !== undefined);
  // Codex signs in without its client, so the first launch leaves that install to Settings.
  const codexClient = variant === "foot" && missing.includes("codex") && !signInOff;
  const whole = providers.length + (customRow ? 1 : 0) <= WHOLE_LIST && !codexClient;
  const hidden = !whole && !providers.every(forward);
  const wide = whole || more || !hidden;
  const shownOf = (group: readonly ProviderView[]) =>
    [...group].sort((a, b) => rank(a) - rank(b)).filter((entry) => wide || forward(entry));
  const crew = shownOf(groups.crew);
  return (
    <div className="fm-ai-list" data-connect-chips={variant} data-wide={wide || undefined}>
      <div className="fm-ai-rows">
        {shownOf(groups.firstmate).map(chip)}
        {crew.length > 0 && (
          <div className="fm-ai-crew" data-connect-group="crew">
            {crew.map(chip)}
          </div>
        )}
        {wide && customRow && (
          <button
            type="button"
            className="fm-ai-row"
            data-connect-custom-api
            disabled={place === "there" && !custom?.onOpen}
            title={place === "there" ? custom?.note : undefined}
            onClick={() => (place === "there" ? custom?.onOpen?.() : setCustomOpen(true))}
          >
            <b>{m.accountsConnectCustomApi()}</b>
            {place === "there" && custom?.note && (
              <span className="fm-connect-chip-note">{custom.note}</span>
            )}
          </button>
        )}
      </div>
      {(children || hidden || codexClient) && (
        <div className="fm-ai-foot">
          {children}
          {wide && codexClient && (
            <Button
              variant="ghost"
              data-install-client="codex"
              disabled={installing !== undefined}
              onClick={() => setups?.install("codex")}
            >
              {m.accountsInstallCodex()}
            </Button>
          )}
          {hidden && (
            <Button
              variant="ghost"
              data-connect-more=""
              aria-expanded={more}
              onClick={() => setMore(!more)}
            >
              {more ? m.cardFilesShowFewer() : m.storyCardMore()}
            </Button>
          )}
        </div>
      )}
      {customOpen && (
        <CustomApiDialog label={m.accountsCustomApiAddTitle()} onClose={() => setCustomOpen(false)}>
          <CustomApiForm firstSetup={variant === "stage"} onClose={() => setCustomOpen(false)} />
        </CustomApiDialog>
      )}
    </div>
  );
}

/** The notes a chip on a computer that runs work carries. */
export const CONNECT_CHIP_NOTES = {
  /** A Claude chip on a computer that runs work, where Claude Code is not installed. */
  get installClaudeThere() {
    return m.accountsConnectInstallClaudeThere();
  },
  /** A Custom API chip on a computer that runs an older Firstmate. */
  get updateThere() {
    return m.accountsConnectUpdateThere();
  },
} as const;

/**
 * The sign-in a provider offers; two means the person picks first. A
 * provider that signs in with a code (Copilot, Kimi Code) starts it at once
 * (INF-838), and one Pi offers only a key for (OpenCode Go) asks for it.
 */
export function connectMethods(
  provider: Pick<ProviderView, "id" | "authTypes">,
): ("oauth" | "api_key")[] {
  const methods = provider.authTypes.filter((type) => type === "oauth" || type === "api_key");
  return catalogEntry(provider.id)?.codeSignIn && methods.includes("oauth") ? ["oauth"] : methods;
}

/**
 * Whether pressing a provider's chip opens a step before its sign-in: a
 * choice between two ways in, or the words a provider's terms need said
 * first (Antigravity, INF-3776). Otherwise its one way in starts at once.
 */
export function asksFirst(provider: Pick<ProviderView, "id" | "authTypes">): boolean {
  return (
    connectMethods(provider).length > 1 || catalogEntry(provider.id)?.signInWarning !== undefined
  );
}

/**
 * A provider that signs in either way asks which, before anything opens:
 * the browser bounce, or a pasted key. Rendered like Pi's own select, in
 * the same aside, so the two flows read as one. A provider with one way in
 * never shows this.
 */
export function AuthMethodChoice({
  provider,
  onPick,
  onCancel,
  framed = false,
  placeName,
}: {
  provider: ProviderView;
  onPick: (type: "oauth" | "api_key") => void;
  onCancel: () => void;
  framed?: boolean;
  placeName?: string;
}) {
  const catalogWarning = catalogEntry(provider.id)?.signInWarning;
  const warning =
    catalogWarning && provider.id === ANTIGRAVITY_PROVIDER_ID && placeName
      ? { ...catalogWarning, sentences: ANTIGRAVITY_SIGN_IN_WORDS.sentencesAt(placeName) }
      : catalogWarning;
  const methods = connectMethods(provider);
  const body = warning ? (
    <SignInWarningStep
      providerId={provider.id}
      warning={warning}
      onGo={() => onPick(methods[0] ?? "oauth")}
      onCancel={onCancel}
    />
  ) : (
    <div
      className="fm-connect-aside"
      data-connect-method={provider.id}
      style={{ display: "flex", flexDirection: "column", gap: 10, paddingTop: 4 }}
    >
      <div style={{ fontSize: "var(--text-sm)", color: "var(--fg-1)" }}>
        {m.accountsConnectHow({ provider: provider.name })}
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Button variant="primary" size="sm" onClick={() => onPick("oauth")}>
          {m.accountsConnectBrowser()}
        </Button>
        <Button variant="secondary" size="sm" onClick={() => onPick("api_key")}>
          {API_KEY_LABEL}
        </Button>
        <Button variant="ghost" size="sm" data-step-back="" onClick={onCancel}>
          {m.accountsConnectCancel()}
        </Button>
      </div>
    </div>
  );
  return framed ? (
    <div className="fm-connect-aside-frame" data-connect-aside="">
      {body}
    </div>
  ) : (
    body
  );
}

/**
 * What a provider's terms need said before its sign-in starts (design skill
 * `components/core/ConnectChips`): the title, the sentences, the links that
 * open in the browser, then the button that starts the sign-in beside Not
 * now. Nothing runs until the person presses the first.
 */
function SignInWarningStep({
  providerId,
  warning,
  onGo,
  onCancel,
}: {
  providerId: string;
  warning: SignInWarning;
  onGo: () => void;
  onCancel: () => void;
}) {
  const titleId = useId();
  return (
    <section
      className="fm-connect-aside fm-sign-in-warning"
      data-connect-method={providerId}
      data-sign-in-warning={providerId}
      aria-labelledby={titleId}
    >
      <div id={titleId} className="fm-sign-in-warning-title">
        {warning.title}
      </div>
      {warning.sentences.map((sentence) => (
        <p key={sentence} className="fm-sign-in-warning-line">
          {sentence}
        </p>
      ))}
      <div className="fm-sign-in-warning-links">
        {warning.links.map((link) => (
          <a
            key={link.url}
            href={link.url}
            className="fm-sign-in-warning-link"
            onClick={(event) => {
              event.preventDefault();
              void window.heygm.app.openExternal(link.url).catch(() => {});
            }}
          >
            {link.label}
          </a>
        ))}
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Button variant="primary" size="sm" onClick={onGo}>
          {warning.go}
        </Button>
        <Button variant="ghost" size="sm" onClick={onCancel}>
          {warning.notNow}
        </Button>
      </div>
    </section>
  );
}

/**
 * The app's own words for a sign-in's ways in, by the ids Pi sends (Codex
 * asks this way), so no provider's inner words show (INF-17677). A question
 * holding any other option keeps the provider's words whole.
 */
function signInWays(prompt: AuthPromptView): Readonly<Record<string, string>> | undefined {
  const ways: Readonly<Record<string, string>> = {
    browser: m.accountsConnectBrowser(),
    device_code: m.accountsConnectDeviceCode(),
  };
  return prompt.kind === "select" && prompt.options?.every((option) => ways[option.id])
    ? ways
    : undefined;
}

/**
 * Presses the Back or Cancel of the step shown in `root`, for Escape: each
 * step marks its own with `data-step-back`. False with none to press.
 */
export function stepBack(root: HTMLElement): boolean {
  const back = root.querySelector<HTMLButtonElement>("[data-step-back]:not(:disabled)");
  back?.click();
  return back !== null;
}

export function AuthPromptPanel({
  prompt,
  promptValue,
  onPromptValue,
  onAnswer,
}: {
  prompt: AuthPromptView;
  promptValue: string;
  onPromptValue: (value: string) => void;
  onAnswer: (value: string | null) => void;
}) {
  const entry = catalogEntry(prompt.providerId);
  const keyWhere = prompt.kind === "secret" ? entry?.keySignIn : undefined;
  const ways = entry && signInWays(prompt);
  // A key or a code is needed; only a text question may be left blank.
  const empty = prompt.kind !== "text" && promptValue.trim() === "";
  return (
    <div
      className="fm-connect-aside"
      style={{ display: "flex", flexDirection: "column", gap: 10, paddingTop: 4 }}
    >
      <div style={{ fontSize: "var(--text-sm)", color: "var(--fg-1)" }}>
        {ways ? m.accountsConnectHow({ provider: entry.name }) : prompt.message}
      </div>
      {keyWhere && entry && (
        <div data-connect-key-where="" style={{ fontSize: "var(--text-sm)", color: "var(--fg-2)" }}>
          {m.accountsConnectKeyWhere({ site: keyWhere.site, provider: entry.name })}
        </div>
      )}
      {prompt.kind === "select" && prompt.options ? (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {prompt.options.map((option) => (
            <Button
              key={option.id}
              variant={ways && option.id === "browser" ? "primary" : "secondary"}
              size="sm"
              onClick={() => onAnswer(option.id)}
            >
              {ways?.[option.id] ?? option.label}
            </Button>
          ))}
          <Button variant="ghost" size="sm" data-step-back="" onClick={() => onAnswer(null)}>
            {m.accountsConnectCancel()}
          </Button>
        </div>
      ) : (
        <form
          style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}
          onSubmit={(event: React.FormEvent) => {
            event.preventDefault();
            if (!empty) onAnswer(promptValue);
          }}
        >
          <div style={{ flex: 1, minWidth: 220 }}>
            <Input
              mono
              type={prompt.kind === "secret" ? "password" : "text"}
              value={promptValue}
              placeholder={prompt.placeholder ?? ""}
              onChange={(event) => onPromptValue(event.target.value)}
              autoFocus
            />
          </div>
          <Button variant="primary" size="sm" type="submit" disabled={empty}>
            {m.accountsConnectSubmit()}
          </Button>
          <Button variant="ghost" size="sm" data-step-back="" onClick={() => onAnswer(null)}>
            {m.accountsConnectCancel()}
          </Button>
        </form>
      )}
    </div>
  );
}
