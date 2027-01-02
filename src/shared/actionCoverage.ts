import { COMPUTER, HERE } from "./deviceNames";
import type { CoreInvokeChannel, InvokeChannel } from "./ipc";

/** A request the window answers itself, never the core. */
type HostInvokeChannel = Exclude<InvokeChannel, CoreInvokeChannel>;

/**
 * Why the GM does not run a request or a setting itself, from a
 * closed set (docs/primitives/app-actions.md, "What stays outside the
 * catalog"): a credential (a sign-in, key, secret value or joining link),
 * the person's consent the app holds for their own click, an act that
 * cannot be undone or ends running work (destructive), another computer's
 * own report or act, a recorded person ruling, a request only the studio or a
 * panel's own code sends (studio-only), the window's own program on the
 * computer the person is at, which the GM's tools do not reach
 * (window), or a report, view stamp or conversation nobody chooses
 * (not-a-setting). The person's click alone is no ground.
 */
export const EXCEPTION_GROUNDS = [
  "credential",
  "consent",
  "destructive",
  "other-computer",
  "ruling",
  "studio-only",
  "window",
  "not-a-setting",
] as const;
export type ExceptionGround = (typeof EXCEPTION_GROUNDS)[number];
/** One excuse: its ground, then why in words. */
export type ActionException = readonly [ExceptionGround, string];

/** A helper's tool callback, asked by the computer that holds its conversation (src/shared/work.ts). */
// i18n-exempt: coverage reasons, read by the coverage check and its tests, never shown
const WORK_REQUEST: ActionException = [
  "studio-only",
  "A helper's own work, asked by the computer that runs it; not an app setting",
];

// i18n-exempt: an inventory reason the channel parity test reads, never shown
const CARD_CLICKS: ActionException = ["consent", "Person card clicks"];

// i18n-exempt: an inventory reason the channel parity test reads, never shown
const PLAYTEST_CONSENT: ActionException = [
  "consent",
  "The person's own yes to looking for engines and running games on their computer (docs/playtest.md)",
];

// i18n-exempt: an inventory reason the channel parity test reads, never shown
const GAME_JUDGE: ActionException = [
  "consent",
  "The person's own choice to spend a little of their AI on a second opinion (docs/game-judge.md)",
];

// i18n-exempt: an inventory reason the channel parity test reads, never shown
const STORY_WORDS: ActionException = [
  "window",
  "The person's own words on the Story screen; an agent changes a story only by suggesting through the story tool",
];

/** Operations which are not app settings, with the reason they stay outside the table. */
// i18n-exempt: coverage reasons, read by the coverage check and its tests, never shown
export const ACTION_EXCEPTIONS: Partial<Record<CoreInvokeChannel, ActionException>> = {
  "gm:models:reasoning:persistent:set": [
    "ruling",
    "The person ruled that only they choose Persistent reasoning, in Settings or by naming it for one task",
  ],
  "gm:secrets:entry": [
    "credential",
    "The person's trusted secure entry; never a GM operation or an agent-authored form",
  ],
  "gm:secrets:enroll": [
    "credential",
    "A device offers its approval key; only a fresh confirmation on the home or an eligible controlling computer can enroll it",
  ],
  "gm:secrets:enroll-confirm": [
    "credential",
    "Only the asking computer spends the pass after fresh confirmation; a signature is optional only for first setup or when neither the home nor an enrolled controlling computer can confirm",
  ],
  "gm:secrets:decide": [
    "consent",
    "A device's signed decision on one exact use or on one shared card's exact signed list of uses, or its refusal; never a GM operation",
  ],
  "gm:secrets:paired-copy": [
    "credential",
    "An enrolled computer signs one exact clipboard copy after Touch ID or Windows Hello; no agent or renderer receives the value",
  ],
  "gm:secrets:keep": [
    "credential",
    "The person's typed values on an ask card the app drew, sent with its one-time pass; never a GM operation or an agent-authored form",
  ],
  "gm:secrets:bring": [
    "credential",
    "The person's ticks on a bring card the app drew, sent with its one-time pass; it carries no value and is never a GM operation",
  ],
  "gm:auth:install-client": [
    "consent",
    "Only the person's own Install on the named computer starts its vendor installer",
  ],
  "gm:accounts:allowance-reader": [
    "consent",
    "Sets the command HeyGM runs every five minutes; only the person's own Save after seeing the whole command sets it, and the GM may only open the sheet",
  ],
  "gm:settings:hooks:change": [
    "consent",
    "Turns a person's hook on to run at every helper call, or writes one; only the person's own Turn on after seeing the exact command and files sets it, and the GM never turns one on",
  ],
  "gm:accounts:allowance-reader-check": [
    "consent",
    "Runs a command the person typed, once, on their Check now; the GM never runs one",
  ],
  "gm:quota:opened": [
    "not-a-setting",
    "The person opening Subscriptions, which reads an allowance read only on a press; the asked refresh-usage reads it all",
  ],
  "gm:retention:kept-files:remove": [
    "destructive",
    "Deletes every kept working file for good, on the person's Remove in Settings → GM and helpers",
  ],
  "gm:settings:usage-connection:save": [
    "credential",
    // i18n-exempt: an inventory reason the channel parity test reads, never shown
    "The person's reporting connection carries header values typed into Settings and kept in Secrets; never a GM operation, since no value may pass through an agent",
  ],
  "gm:settings:web-search:add": [
    "credential",
    // i18n-exempt: an inventory reason the channel parity test reads, never shown
    "Adds a search service with the key the person typed into Settings, kept in Secrets; never a GM operation, since no key may pass through an agent",
  ],
  "gm:settings:web-search:remove": [
    "destructive",
    // i18n-exempt: an inventory reason the channel parity test reads, never shown
    "Removes a search service and forgets its kept key on the person's click in Settings",
  ],
  "gm:settings:usage-connection:remove": [
    "destructive",
    // i18n-exempt: an inventory reason the channel parity test reads, never shown
    "Stops reporting and forgets the connection's kept headers on the person's click in Settings",
  ],
  "gm:devices:tailscale:logout": [
    "consent",
    // i18n-exempt: an inventory reason the channel parity test reads, never shown
    "Signs this computer's built-in Tailscale device out on the person's click in Settings -> Devices",
  ],
  "gm:converse": ["not-a-setting", "Conversation, not an app setting"],
  "gm:conversation:take-back": ["not-a-setting", "Conversation, not an app setting"],
  "gm:projects:suggest-tags": [
    "not-a-setting",
    "Conversation: the person's Suggest tags press asks the GM for tags, not an app setting",
  ],
  "gm:game:start": [
    "not-a-setting",
    "The person starts their game's own plan, a file in that project (docs/game-path.md), not an app setting",
  ],
  "gm:game:change": [
    "not-a-setting",
    "The person's own answers about their game, a file in that project (docs/game-path.md), not an app setting",
  ],
  "gm:game:decide": [
    "not-a-setting",
    "The person's own change to a decision about their game, a file in that project (docs/game-notebook.md), not an app setting",
  ],
  "gm:game:remember": [
    "not-a-setting",
    "The person's own choices for their next games, kept and forgotten on the path's own screen (docs/game-path.md), not an app setting",
  ],
  "gm:game:first-version": [
    "not-a-setting",
    "The person asks for their game's first version, which starts a task (docs/game-path.md), not an app setting",
  ],
  "gm:game:small-change": [
    "not-a-setting",
    "The person asks for a small change to their game, which starts a task (docs/game-path.md), not an app setting",
  ],
  "gm:game:fix-note": [
    "not-a-setting",
    "The person asks to fix what a player said about their game, which starts a task (docs/game-path.md), not an app setting",
  ],
  "gm:game:round-answer": [
    "not-a-setting",
    "The person answers the card about a round of building, which may start a task (docs/game-path.md), not an app setting",
  ],
  "gm:game:mail-save": [
    "not-a-setting",
    "The person chooses where their own game's player messages come from (docs/game-path.md), not an app setting",
  ],
  "gm:game:mail-gather": [
    "not-a-setting",
    "The person gathers what players say about their game (docs/game-path.md), not an app setting",
  ],
  "gm:game:play": [
    "not-a-setting",
    "The person opens their own game to play it (docs/game-path.md), not an app setting",
  ],
  "gm:game:fresh-choices": [
    "not-a-setting",
    "The person asks for new answers to one question about their game (docs/game-path.md), not an app setting",
  ],
  "gm:game:name": [
    "not-a-setting",
    "The app suggests a name the person accepts or changes before a game starts (docs/game-path.md), not an app setting",
  ],
  "gm:game:add-picture": [
    "not-a-setting",
    "A picture the person picks for their game, a file in that project (docs/game-path.md), not an app setting",
  ],
  "gm:game:editor-save": [
    "not-a-setting",
    "What the person saves on an editor of their game, files in that project (docs/game-editors.md), not an app setting",
  ],
  "gm:repos:offer-folder": [
    "consent",
    // i18n-exempt: an inventory reason the channel parity test reads, never shown
    "A folder the person dropped on the message box puts up the project setup card; nothing is added until their Add project click there",
  ],
  "gm:cards:act": CARD_CLICKS,
  "gm:cards:close": CARD_CLICKS,
  "gm:cards:note-done": CARD_CLICKS,
  "gm:cards:show-past": [
    "not-a-setting",
    "Compatible closed-card gesture; the asked show-card action uses gm:cards:show for live and closed cards",
  ],
  "gm:cards:open-page": [
    "window",
    "The person's click on a card's page from its task's project; it opens the task's browser and sets nothing",
  ],
  "gm:cards:reply": ["not-a-setting", "Conversation, not an app setting"],
  // The person's unsent picks, words and notes on a card, kept for every window until a press or reply sends them.
  "gm:cards:draft": CARD_CLICKS,
  "gm:playtest:judge": GAME_JUDGE,
  "gm:playtest:look": PLAYTEST_CONSENT,
  "gm:playtest:place": PLAYTEST_CONSENT,
  "gm:playtest:answer": PLAYTEST_CONSENT,
  "gm:playtest:forget": PLAYTEST_CONSENT,
  // docs/card-links.md: only the person's own Create link or Update link sends any part of a card.
  "gm:card-links:create": [
    "consent",
    "The person's Create link, which publishes a card to whoever has its link; nothing else sends a card",
  ],
  "gm:card-links:update": [
    "consent",
    "The person's Update link, which publishes a card's new version to whoever has its link",
  ],
  "gm:card-links:end": [
    "destructive",
    "Ends a shared card's link; the service deletes its copy and the link stops opening",
  ],
  "gm:card-link-input:remove": [
    "destructive",
    "Removes a viewer's note and its replies from a shared card's page and from the app",
  ],
  "gm:card-links:show-decision": [
    "consent",
    "The person's choice to tell a shared card's viewers what they decided",
  ],
  "gm:task:steer": [
    "not-a-setting",
    "The person's own line in a task's Helper tab; conversation, not an app setting",
  ],
  "gm:task:interrupt": [
    "consent",
    "The person's own key or click in a task's Helper tab; nothing is set",
  ],
  "gm:task:switch-model": [
    "consent",
    "The person's own pick or Keep on a task record; the GM switches with update_task",
  ],
  "gm:task:switch-effort": [
    "consent",
    "The person's own Change now or Keep on a task record; the GM names an effort with update_task",
  ],
  "gm:auth:prompt-reply": ["credential", "Sign-in interaction"],
  "gm:auth:cancel": ["credential", "Sign-in cancellation"],
  "gm:accounts:custom:connect": ["credential", "Sign-in preparation"],
  "gm:accounts:custom:prepare": ["credential", "Sign-in preparation"],
  "gm:accounts:custom:check": ["credential", "Sign-in check"],
  "gm:accounts:custom:recheck": ["credential", "Sign-in check"],
  "gm:accounts:custom:discover": ["credential", "Sign-in discovery"],
  "gm:accounts:custom:cancel": ["credential", "Sign-in cancellation"],
  "gm:forges:cancel": ["credential", "Sign-in cancellation"],
  "gm:integrations:sign-in-again": [
    "credential",
    "Sign-in interaction: an MCP server's sign-in made again in the person's browser from its row",
  ],
  "gm:integrations:sign-in-cancel": ["credential", "Sign-in cancellation"],
  "gm:integrations:forget-place": [
    "consent",
    "The person's Remove on a place their Always allow here kept, in Settings; it takes back their own yes",
  ],
  "gm:integrations:sign-in-page": [
    "credential",
    "Sign-in interaction: the waiting sign-in's page opened once more in the person's browser",
  ],
  "gm:integrations:sign-in-return": [
    "credential",
    "Sign-in interaction: the browser's return from the computer the person is at, handed once to the waiting sign-in",
  ],
  "gm:devices:stop": ["credential", "Closes the person's own open link; nothing is set"],
  "gm:devices:added-address:add": [
    "other-computer",
    "A paired window gives the address it reached its GM at with that computer's key; only that window gives it",
  ],
  "gm:devices:push": [
    "other-computer",
    "A paired phone handing where its cards are pushed; not an app setting, and only that phone hands it",
  ],
  "gm:devices:fold": [
    "other-computer",
    "A Mac's own window folds its second row into the one its work keeps, proved by that row's key; never a GM operation",
  ],
  "gm:devices:carry-on": [
    "consent",
    // i18n-exempt: a channel's coverage reason, read by the coverage check, never shown
    "The person's own Carry its tasks on in Settings -> Devices, after its one question; the GM moves a task off a computer out of reach with move_task's leave_behind on the person's yes",
  ],
  "gm:devices:add": [
    "credential",
    `Adds a ${COMPUTER.one} over Remote Login on the person's click in Settings; device-invite only offers the card, and the feed says each step`,
  ],
  "gm:app:reset-prepare": [
    "destructive",
    "Reset HeyGM's own undoing before the wipe, asked only by the window's own program after the person's click and the system's confirmation",
  ],
  "gm:devices:home-at": [
    "credential",
    `Sets the GM up on another ${COMPUTER.one} over the person's own SSH from the welcome screen, on their click, with their password once`,
  ],
  "gm:devices:home-at-cancel": [
    "consent",
    "The person's own Cancel on the welcome screen's setup on another computer",
  ],
  "gm:admin-step:home": [
    "consent",
    "Checks a current step for the controlling computer's own program and records the outcome after the person reviewed it; no agent may run it",
  ],
  "gm:home-reset:start": [
    "destructive",
    "Resets this computer when a computer that controls its GM asks, after the person's click and that computer's own system confirmation; asked only by that computer's program, never a page, a phone or a command",
  ],
  "gm:devices:link-at": [
    "credential",
    `One step of joining another ${COMPUTER.one} by its address on the person's click, asked only by the window's own program of the command it started; the link it answers never reaches a page or a command`,
  ],
  "gm:devices:update": [
    "credential",
    `Updates HeyGM on a ${COMPUTER.one} added by its address on the person's click; device-update only offers the card, and the feed says each step`,
  ],
  "gm:devices:update-later": [
    "consent",
    `The person's own Update later on a ${COMPUTER.one}'s row while its work is saved, which lets its update go; a model cannot choose it`,
  ],
  "gm:view:answer": [
    "window",
    "A window's own answer to what the GM asked of it; the asked change is that line's",
  ],
  "gm:devices:work-setup": [
    "other-computer",
    `A ${COMPUTER.one}'s own window telling its home what it found of its background work at each welcomed connection; nothing is set`,
  ],
  "gm:devices:app-follow": [
    "other-computer",
    // i18n-exempt: a channel's coverage reason, read by the coverage check, never shown
    `The app open on another ${COMPUTER.one} telling its home how it catches up with the home's version; nothing is set`,
  ],
  "gm:devices:update-app": [
    "consent",
    // i18n-exempt: a channel's coverage reason, read by the coverage check, never shown
    `The person's own Update app in Settings, asking the app open on another ${COMPUTER.one} to update to this one's version and start again; a model cannot grant it`,
  ],
  "gm:devices:change-address": [
    "consent",
    `Reaches a ${COMPUTER.one} added by its address at another address on the person's click in Settings, once a look there finds the same computer`,
  ],
  "gm:home-move:start": [
    "destructive",
    `Moves the GM to a ${COMPUTER.one} on the person's Move now in Settings; the Ready list says each step`,
  ],
  "gm:standby:keep-home": [
    "destructive",
    `Keeps one of two homes that answer with one number on the person's click in Settings; the other steps down to a ${COMPUTER.one} that keeps a copy`,
  ],
  "gm:standby:other-home": [
    "other-computer",
    `A window that hears another home with this one's number tells this home, which holds every act that cannot be undone and asks the person to keep one in Settings`,
  ],
  "gm:standby:keep-secrets": [
    "credential",
    `Asks a ${COMPUTER.one} that keeps a copy to keep the Secrets sealed with its own lock, on the person's click in Settings; nothing is kept until the person confirms there`,
  ],
  "gm:home-move:look-for-space": [
    "consent",
    `The person's Look for space to free under the move's space line, their yes to a read-only look on that ${COMPUTER.one} on their plan's allowance; it tells the GM, and a model cannot grant it`,
  ],
  "gm:home-move:start-here": [
    "destructive",
    "Starts the GM here again on the person's confirmed click, after the computer it moved to stayed out of reach",
  ],
  "gm:devices:sign-in": [
    "credential",
    "Sign-in on a computer that runs work, started by the person's click",
  ],
  "gm:devices:sign-in:answer": [
    "credential",
    "Sign-in interaction: what the person typed goes to that computer once and is kept nowhere",
  ],
  "gm:devices:sign-in:cancel": ["credential", "Sign-in cancellation"],
  "gm:devices:sign-out": ["credential", "Signs a computer that runs work out of its own account"],
  "gm:devices:forge-sign-in": [
    "credential",
    "GitHub sign-in on a computer that runs work, started by the person's click in Settings",
  ],
  "gm:devices:forge-sign-in-cli": [
    "credential",
    "GitHub sign-in through a computer's own GitHub CLI, on the person's click in Settings",
  ],
  "gm:devices:forge-sign-in-key": [
    "credential",
    "GitLab or GitHub Enterprise key sign-in on a computer that runs work, on the person's click in Settings; the key goes there once",
  ],
  "gm:devices:forge-sign-in-browser": [
    "credential",
    "GitLab browser sign-in on a computer that runs work, started by the person's click in Settings",
  ],
  "gm:devices:forge-sign-out": [
    "credential",
    "Signs a computer that runs work out of its own GitHub sign-in",
  ],
  "gm:devices:custom:connect": [
    "credential",
    "Sign-in preparation: the key, headers or token command go to that computer once; the command runs there and its output stays private",
  ],
  "gm:devices:custom:check": ["credential", "Sign-in check on a computer that runs work"],
  "gm:devices:custom:discover": ["credential", "Sign-in discovery on a computer that runs work"],
  "gm:devices:custom:cancel": ["credential", "Sign-in cancellation"],
  "gm:devices:custom:save": [
    "credential",
    "Saves a custom API connection on a computer that runs work",
  ],
  "gm:devices:custom:recheck": ["credential", "Sign-in check on a computer that runs work"],
  "gm:settings:local-orchestrator:set": ["not-a-setting", "Development-only model control"],
  "gm:tasks:opened": ["not-a-setting", "View stamp"],
  "gm:task:pin": [
    "window",
    "The person's own pin in Tasks, on the task board or on the record; what the Tasks panel lists first, never an app setting",
  ],
  "gm:task:tags": [
    "window",
    "The person's own Edit tags on a task's record; the GM sets a task's tags with update_task, never an app setting",
  ],
  "gm:browser:stop": ["window", "The person's click in a task's browser view; nothing is set"],
  "gm:browser:reopen": ["window", "The person's click in a task's browser view; nothing is set"],
  "gm:devices:stop-command": [
    "window",
    "Stops only the command waiting on the task's live macOS question",
  ],
  "gm:browser:take": ["window", "The person's click in a task's browser view; nothing is set"],
  "gm:browser:ask": [
    "consent",
    "The person's Allow once, Use passkey, Not now or Show Chrome window in a task's browser view, for that page until they return control; nothing is set",
  ],
  "gm:browser:return": ["window", "The person's click in a task's browser view; nothing is set"],
  "gm:browser:size": [
    "window",
    "The room the person's maximized task browser view gives its page; nothing is set",
  ],
  "gm:browser:input": [
    "window",
    "The person's own presses and typing in a task's browser while they have control; nothing is set",
  ],
  "gm:update:install": [
    "consent",
    "The person's own update-and-restart consent in the update panel; a model cannot grant it",
  ],
  "gm:update:password-free-off": [
    "consent",
    "The person's own Turn off of updates with no password on the Version row; a model cannot choose it",
  ],
  "gm:update:later": [
    "consent",
    "The person's own Update later in the update panel, which lets an update go; a model cannot choose it",
  ],
  "gm:home-update:install": [
    "consent",
    "The person's own Update of the GM's computer from a paired phone or Mac, after its confirmation; a model cannot grant it",
  ],
  "gm:home-update:later": [
    "consent",
    "The person's own Update later of the GM's computer from a paired phone or Mac; a model cannot choose it",
  ],
  "gm:home-update:check": [
    "consent",
    "The person's own Check for updates of the GM's computer from another computer, the first step of its Update; a model cannot press it",
  ],
  "gm:home-update:channel": [
    "consent",
    "The person's own Update channel choice for the GM's computer from another computer, which every computer then follows; a model cannot choose it",
  ],
  "gm:browser:sign-ins:automatic": [
    "consent",
    "The person's separate grant or revocation of saved website account access; the GM never changes it",
  ],
  "gm:browser:sign-ins:remove": [
    "credential",
    "The person's own Remove of a saved website sign-in; the GM never removes one",
  ],
  "gm:browser:sign-ins:remove-all": [
    "credential",
    "The person's own Remove all of a computer's website sign-ins; the GM never removes them",
  ],
  "gm:cards:seen": ["not-a-setting", "View stamp"],
  "gm:cards:seen-update": ["not-a-setting", "View stamp"],
  "gm:settings:sharing:viewed": ["not-a-setting", "View stamp"],
  "gm:settings:own-list:remove": [
    "window",
    "Remove beside Yours in Settings; the GM removes through the ambient-own-style and own-theme lines, which save the list without it",
  ],
  "gm:settings:own-list:join": [
    "not-a-setting",
    "A paired computer's own styles and themes joining the one list once, on its first connect after the update; no control",
  ],
  "gm:settings:sharing:phone": [
    "other-computer",
    "A paired phone handing its own usage events to Diagnostics; not an app setting",
  ],
  "gm:settings:sharing:report": [
    "other-computer",
    "A paired phone sending the report the person read and pressed Send on; not an app setting",
  ],
  "gm:star:opened": [
    "not-a-setting",
    "The stamp main keeps when the person opens the project's page; nothing is set",
  ],
  "gm:app:first-run:studio-word": ["not-a-setting", "First-run view stamp"],
  "gm:plugins:fetch": ["studio-only", "Panel internal operation"],
  "gm:plugins:invoke": ["studio-only", "Panel internal operation"],
  "gm:plugins:db": ["studio-only", "Panel internal operation"],
  "gm:plugins:update": [
    "studio-only",
    "The person's Update panel on a panel whose background work the app refused; it tells the GM, which starts the update, and nothing is set",
  ],
  "gm:settings:runbooks:apply": [
    "consent",
    "The person's Apply of a change to a project runbook they did not merge, at the commit Settings showed: new words reaching the GM and studio wait for their own click, never a GM operation",
  ],
  "gm:settings:project-panels:apply": [
    "consent",
    "The person's Apply of a change to a project panel they did not merge, at the commit Settings showed: new code drawing in the window waits for their own click, never a GM operation",
  ],
  "gm:settings:project-panels:set": [
    "consent",
    "The person's switch on a panel from a project's own folder: turning it on grants a repository's code what its add card names, which only their click on that card gives",
  ],
  "gm:plugins:allow": [
    "consent",
    "The status mark's Allow on a project panel whose newer version asks for more: it puts up the add card, whose click alone grants the new reads",
  ],
  "gm:settings:runbooks:add": [
    "consent",
    "Settings → GM and helpers checks what the person typed and puts up its add card, whose click alone adds it; the GM asks the same through install_plugin",
  ],
  "gm:settings:runbooks:remove": [
    "destructive",
    "Deletes an added runbook's files and its panels' saved data on the person's Remove in Settings → GM and helpers; the GM removes one through the runbook installer's remove action",
  ],
  "gm:plugins:remove": [
    "destructive",
    "The person's own Remove of a panel after its question deletes its files and saved data; the GM removes one through personalize",
  ],
  "gm:plugins:pressed": [
    "consent",
    "The person's own press in a panel's page, as the window counts their gestures in a frame: it lets the panel start sound later, which only their press gives",
  ],
  "gm:plugins:ask-gm": [
    "studio-only",
    "The person's Ask the GM on a panel whose reads keep failing; it tells the GM, which looks into them, and nothing is set",
  ],
  "gm:plugins:integrations": [
    "studio-only",
    "A panel's own call on the person's integrations; each action keeps its Settings rule, and the GM reaches them through its own integration tools",
  ],
  "gm:plugins:settings:change": [
    "studio-only",
    "A panel's change of a setting it was granted, on the person's press in it; it runs that setting's own catalog line as the person",
  ],
  "gm:plugins:personal:mounts": [
    "window",
    "The window's own answer about which panels it drew, sent whenever it changes; nothing is set",
  ],
  "gm:local-yes:answer": [
    "consent",
    // i18n-exempt: a channel's coverage reason, read by the coverage check, never shown
    "The person at this computer answering another device's ask in its window; only they may, never the studio",
  ],
  "gm:local-yes:end": [
    "consent",
    // i18n-exempt: a channel's coverage reason, read by the coverage check, never shown
    "The person at this computer ending the yeses it gave; only they may, never the studio",
  ],
  "gm:own-window:here": [
    "window",
    "This computer's window saying it is open beside a GM a command started; nothing is set",
  ],
  "gm:own-window:answer": [
    "window",
    "This computer's window answering what its GM asked of it; nothing is set",
  ],
  "gm:own-window:secret-copy": [
    "credential",
    "This computer's own window takes the value of a Copy value the person confirmed, once, to write it; no agent or renderer receives the value",
  ],
  "gm:window:front": [
    "window",
    // i18n-exempt: a channel's coverage reason, read by the coverage check, never shown
    "A window in a program of its own saying whether it is in front, which holds a phone's pushes; nothing is set",
  ],
  "gm:window:someone-here": [
    "window",
    // i18n-exempt: a channel's coverage reason, read by the coverage check, never shown
    "A window in a program of its own saying whether someone is at its computer, which holds a phone's pushes; nothing is set",
  ],
  "gm:own-window:focused": [
    "window",
    "This computer's window coming to the front, which reads a stale allowance again; nothing is set",
  ],
  "gm:voice:primed": [
    "window",
    "The window's own record of the first hold to talk, after the system was asked about the microphone",
  ],
  "gm:settings:keys:set": [
    "window",
    "The person's own keys, changed in Keyboard settings; the GM never changes a key",
  ],
  "gm:story:outline:save": STORY_WORDS,
  "gm:story:page:save": STORY_WORDS,
  "gm:story:page:remove": STORY_WORDS,
  "gm:story:page:approve": [
    "consent",
    "The person's own approval of a story page, which every helper then follows; an agent only suggests through the story tool",
  ],
  "gm:story:pages:build": [
    "consent",
    "The person's own approval of story pages with their wish to have them in the game; an agent builds them from a task and says where with the story tool",
  ],
  "gm:story:suggestion:answer": [
    "consent",
    "The person's own answer to what AI suggested for their story; no agent accepts a suggestion",
  ],
  "gm:story:on-purpose": [
    "consent",
    "The person's own word that two lines of their story do not clash; an agent cannot quiet a check",
  ],
  "gm:story:write": [
    "window",
    "Asks the writing model for a suggestion from the Story screen; the GM suggests through its own story tool",
  ],
  "gm:story:check": [
    "window",
    "Asks the writing model to compare one page with the approved ones, for the Story screen to show; nothing is set",
  ],
  "gm:story:sort": [
    "window",
    "Asks the writing model what one page's words hold to keep true or to find, as suggestions the person answers on the Story screen",
  ],
  "gm:story:taste": [
    "window",
    "Asks the models the person ticked for the same short moment, so they can pick a writing voice without the names; nothing is set",
  ],
  "gm:story:writer:set": [
    "window",
    "The person's pick of whose voice helps write their story, made in Settings while they compare models",
  ],
  "gm:settings:web-search:set": [
    "consent",
    "The person's own yes to where the studio's searches go, an outside company among them; a model cannot grant it",
  ],
  "gm:settings:paid-job-limit:set": [
    "consent",
    "The person's own limit on what is spent with outside art and sound services before they are asked; a model cannot raise it",
  ],
  "gm:settings:image-generation:set": [
    "consent",
    "The person's own yes to the studio making pictures on their Codex plan, sent to an outside company; a model cannot grant it",
  ],
  "gm:runbooks:folder": [
    "window",
    "The person's click on a runbook's folder button; it makes the folder ready and answers its path, and nothing is set",
  ],
  "gm:update:hold": [
    "consent",
    "The hold this computer's window keeps on the studio's saved work while it installs the person's own update; a model cannot grant it",
  ],
  "gm:work:card": WORK_REQUEST,
  "gm:work:card-refused": WORK_REQUEST,
  "gm:work:close-card": WORK_REQUEST,
  "gm:work:followup": WORK_REQUEST,
  "gm:work:start-program": WORK_REQUEST,
  "gm:work:progress": WORK_REQUEST,
  "gm:work:speed-note": WORK_REQUEST,
  "gm:work:persistent-note": WORK_REQUEST,
  "gm:work:report": WORK_REQUEST,
  "gm:work:reply": WORK_REQUEST,
  "gm:work:revise-required-action": WORK_REQUEST,
  "gm:work:action-gate": WORK_REQUEST,
  "gm:work:github-write": WORK_REQUEST,
  "gm:work:prepare-change": WORK_REQUEST,
  "gm:work:open-change": WORK_REQUEST,
  "gm:work:show-merge-card": WORK_REQUEST,
  "gm:work:check-change": WORK_REQUEST,
  "gm:work:download-artifact": WORK_REQUEST,
  "gm:work:record-knowledge": WORK_REQUEST,
  "gm:work:use-integration": WORK_REQUEST,
  "gm:work:reader-use-integration": WORK_REQUEST,
  "gm:work:ask-integrations-ahead": WORK_REQUEST,
  "gm:work:copy-file": WORK_REQUEST,
  "gm:work:picture": WORK_REQUEST,
  "gm:work:media": WORK_REQUEST,
  "gm:work:handover-file": WORK_REQUEST,
  "gm:work:typeface": WORK_REQUEST,
  "gm:work:job-exit": WORK_REQUEST,
  "gm:work:events": WORK_REQUEST,
  "gm:work:browser": WORK_REQUEST,
  "gm:work:browser-frame": WORK_REQUEST,
  "gm:work:browser-event": WORK_REQUEST,
  "gm:work:secret-use": WORK_REQUEST,
  "gm:work:secret-take": WORK_REQUEST,
  "gm:work:secret-ask": WORK_REQUEST,
  "gm:work:web-search-usage": WORK_REQUEST,
  "gm:work:image-paid": WORK_REQUEST,
  "gm:work:image-usage": WORK_REQUEST,
  "gm:work:secret-bring": WORK_REQUEST,
  "gm:work:sign-in": [
    "other-computer",
    "A computer's own sign-in, told to its home; not an app setting",
  ],
  "gm:work:sign-ins": [
    "other-computer",
    "A computer's own sign-ins, told to its home; not an app setting",
  ],
  "gm:work:silent": [
    "other-computer",
    "A computer's own server woken or restarted by its guard, told to its home; no one asks it in the app",
  ],
  "gm:work:policy": [
    "other-computer",
    "A computer's administrator policy, told to its home; no one changes it in the app",
  ],
  "gm:call:start": [
    "window",
    "A call through this window's own microphone and speakers, which only the person at it starts",
  ],
  "gm:call:audio": ["window", "The person's speech on a call, from this window's microphone"],
  "gm:call:card": ["window", "The card in front of the person on a call, as this window shows it"],
  "gm:call:moved": ["window", "What this window's run of a call's move on its card stack came to"],
  "gm:call:output": [
    "window",
    "Where the phone that started a call plays the voice, as it reads its own sound",
  ],
  "gm:call:end": ["window", "Hangs up the call this window started"],
  "gm:settings:live-voice:set": [
    "consent",
    "Picks the model a call's speech goes to; only the person's own approval screen and test call keep a pick",
  ],
  "gm:live-voice:key:set": ["credential", "Keeps the person's Gemini key in Secrets for calls"],
  "gm:live-voice:key:remove": ["credential", "Forgets the Gemini key kept for calls"],
};

/** Field exceptions name state inside a claimed request that no action changes, with their ground. */
// i18n-exempt: coverage reasons, read by the coverage check and its tests, never shown
export const ACTION_FIELD_EXCEPTIONS: Partial<
  Record<CoreInvokeChannel, Record<string, ActionException>>
> = {
  "gm:integrations:add": {
    signIn: [
      "credential",
      "Opens the server's sign-in in the person's browser from Settings; the GM's add never passes it, and integration-add hands the person the form",
    ],
    attempt: [
      "not-a-setting",
      "The window's own name for its sign-in wait, so a refilled form ends only that wait; the GM's add starts no sign-in",
    ],
    app: [
      "credential",
      "The ID and secret of an app the person registered at the server, typed into the MCP form for a browser sign-in; the GM's add never passes it, and integration-add hands the person the form",
    ],
    key: [
      "credential",
      "The key of the person's own account at the server, typed into a game tool's form; the GM's add never passes it, and integration-add hands the person the form",
    ],
  },
  "gm:settings:appearance:set": {
    usageWrapped: [
      "window",
      "The Wrapped picture's look, colors, name and order of numbers, picked in Usage's Wrapped view; it changes nothing but that picture",
    ],
    ambientOwnStyles: [
      "not-a-setting",
      "The one list as the look carries it; the GM's computer saves it only through gm:settings:own-list:set (ambient-own-style)",
    ],
    ownColorThemes: [
      "not-a-setting",
      "The one list as the look carries it; the GM's computer saves it only through gm:settings:own-list:set (own-theme)",
    ],
    usageWrappedOpened: [
      "window",
      "The day Wrapped last opened, which the window writes when the person opens it; it only quiets the top bar's December door",
    ],
    privateDetailsShown: [
      "consent",
      "Whether the window draws emails, network addresses and keys in the open is the person's own privacy choice, switched in Settings → Privacy and data, by command search or its key; the GM never shows them",
    ],
  },
  "gm:settings:layout:set": {
    keepStudioOpen: [
      "window",
      "Whether the message box and the panels always stand on the studio or open in its side place; it changes only what the window draws",
    ],
    newsAsCards: [
      "window",
      "Whether finished news stands as cards on the stage or waits in Finished; it changes only what the window draws first",
    ],
    moved: [
      "not-a-setting",
      "The panel a drag in the window moved, which names the person's own Activity line",
    ],
    focusedProjectId: [
      "window",
      "The window's project focus is the person's pick in the top bar's pill or a project chip, and only a hint to the GM (docs/project-focus.md)",
    ],
  },
  "gm:settings:routing:set": {
    dynamicRouting: [
      "not-a-setting",
      "Legacy field; the home ignores attempts to turn routing off",
    ],
  },
  "gm:settings:decisions:set": {
    version: ["not-a-setting", "Stored format version, not a control"],
    egress: ["consent", "Outbound consent: what a decision model may receive"],
  },
  "gm:decisions:use:set": {
    approve: [
      "consent",
      "Turning a use on shows the answering model's approval again; decision-use-off only turns one off",
    ],
    agreed: ["consent", "A use's disclosure the person agreed to before it asks"],
  },
  "gm:secrets:action": {
    "kind=unlock": ["credential", "Unlocking Secrets takes the person's own password"],
    "kind=review-use": ["consent", "A use of a secret waits on the person's own review"],
    "kind=cancel-use": [
      "consent",
      "Withdrawing a use the person reviewed is the person's own answer",
    ],
    "kind=save-rules": ["consent", "Which tasks may use which secret is the person's consent"],
    "kind=forget": ["destructive", "Forgetting a secret deletes it"],
    "kind=end-allowance": [
      "consent",
      "Which task's program may use a secret is the person's consent",
    ],
    "kind=always-on": [
      "consent",
      "Letting the studio use a secret with no card is the person's consent, under their own confirmation",
    ],
    "kind=always-off": [
      "consent",
      "Asking again before each use is the person's choice, confirmed on the secret's own row",
    ],
    "kind=delete-history": ["destructive", "Deleting the record of secret uses"],
    "kind=backup-recovery": ["credential", "A recovery backup holds the key to every secret"],
    "kind=restore-recovery": ["credential", "Restoring takes the person's recovery key"],
    "kind=start-over": ["destructive", "Starting over deletes every secret"],
    "kind=forget-device": ["destructive", "Forgetting a computer ends its access to Secrets"],
    "kind=ask-phone": ["credential", "The paired phone approves with the person's own hand"],
    "kind=cancel-phone": ["credential", "Withdraws a phone approval the person started"],
    "kind=answer": ["credential", "A pass code the person types"],
    "kind=copy": [
      "credential",
      "Copying a secret requires confirmation on the computer receiving it, and the value never reaches an agent",
    ],
    "kind=clear-copy": [
      "credential",
      "Clears a value the person copied with their own confirmation",
    ],
    version: ["credential", "The record a copy is bound to"],
    revision: ["credential", "The record a copy is bound to"],
    request: ["consent", "Names a use the person reviews or withdraws"],
    rules: ["consent", "Which tasks may use which secret"],
    ref: ["destructive", "The secret a forget deletes, or whose studio use the person switches"],
    device: ["destructive", "The computer a forget ends"],
    paired: ["credential", "The phone the person approves on"],
    pass: ["credential", "The pass code the person types"],
    password: ["credential", "The keyring password the person types for a screenless home"],
    proof: [
      "consent",
      "The approving Mac’s signature binds the person’s confirmation to one removal",
    ],
  },
  "gm:devices:invite": {
    phone: [
      "credential",
      "A phone's joining link is a credential the GM never holds; device-invite offers computers",
    ],
    at: [
      "credential",
      "Where a joining link tells a device to dial; the link is a credential the GM never sees",
    ],
  },
};

/**
 * The window's own requests that change something (`surface: "host"`),
 * which the GM's core never answers: each one's ground.
 */
// i18n-exempt: coverage reasons, read by the coverage check and its tests, never shown
export const HOST_ACTION_EXCEPTIONS: Partial<Record<HostInvokeChannel, ActionException>> = {
  "gm:devices:join": [
    "credential",
    `Joins the GM on another ${COMPUTER.one} with the link its person pasted; the link is a credential`,
  ],
  "gm:admin-step:run": [
    "credential",
    "Only the person can give sudo their administrator password for the command they just reviewed",
  ],
  "gm:devices:join-at": [
    "credential",
    `Asks a ${COMPUTER.one} at an address for a joining link over the person's own SSH, with their password once`,
  ],
  "gm:devices:join-held": [
    "credential",
    "Joins with, or forgets, the joining link the window holds",
  ],
  "gm:devices:leave": [
    "destructive",
    `${HERE.This} stops controlling one kept GM, the shown one or the one named; leaving the shown one shows the one shown before it`,
  ],
  "gm:devices:show-gm": [
    "window",
    `Which GM the window on this ${COMPUTER.one} shows; the GM's tools do not reach that window`,
  ],
  "gm:devices:secret-recovery": [
    "credential",
    "Only the approving computer's program signs the selected recovery operation and exchanges its private files",
  ],
  "gm:devices:confirm-move": [
    "credential",
    "The approving computer signs for one move of Secrets only after its own fresh confirmation",
  ],
  "gm:devices:reach-at": [
    "window",
    `The window of a ${COMPUTER.one} out of reach of its GM dials another address from there; the GM's tools do not reach that window`,
  ],
  "gm:devices:set-up-work": [
    "window",
    `The window of a ${COMPUTER.one} sets up its own work half there; device-fix-work asks it from the GM's computer`,
  ],
  "gm:devices:local-tailscale:set": [
    "window",
    `Turns ${HERE.this}'s own built-in Tailscale device on or off from its window; device-tailscale asks for the home ${COMPUTER.one}'s`,
  ],
  "gm:devices:local-tailscale:logout": [
    "window",
    `Signs ${HERE.this}'s own built-in Tailscale device out of its Tailscale account from its window`,
  ],
  "gm:devices:open-sharing": [
    "window",
    `Opens the Sharing settings on the ${COMPUTER.one} whose window asked, to turn on Remote Login there`,
  ],
  "gm:devices:control-from-here": [
    "window",
    `The window of a ${COMPUTER.one} whose Can control was turned back on follows that GM, switching only itself`,
  ],
  "gm:devices:follow-added": [
    "window",
    `The window at a ${COMPUTER.one}'s first launch follows the GM that added it, switching only itself`,
  ],
  "gm:devices:take-over": [
    "destructive",
    `A ${COMPUTER.one} that keeps a copy becomes the GM's computer, confirmed with Touch ID or the password`,
  ],
  "gm:local-yes:work-answer": [
    "consent",
    "The person at a work computer answering another device's ask in its own window; only they may, never the studio",
  ],
  "gm:local-yes:work-end": [
    "consent",
    "The person at a work computer ending the yeses it gave; only they may, never the studio",
  ],
  "gm:update:unsent": [
    "window",
    "A window telling its own app whether it holds words not yet sent, which holds that app's restart onto a newer version; nothing is set",
  ],
  "gm:cards:save-file": [
    "window",
    "Saves a card's file into Downloads on the computer whose window asked",
  ],
  "gm:cards:save-picture": [
    "window",
    "Saves the picture or recording the picture viewer shows into Downloads on the computer whose window asked",
  ],
  "gm:cards:view-file": [
    "window",
    "Opens a card's file in the file viewer of the window the person pressed View in",
  ],
  "gm:game:editor-run": [
    "window",
    "Runs the game on the stage of the editor the person has open; nothing in the game is written",
  ],
  "gm:game:editor-run-close": ["window", "Takes the game off the stage of that editor"],
  "gm:cards:view-close": ["window", "Closes the file viewer of the window the person is at"],
  "gm:plugins:view-kept-file": [
    "window",
    "Opens a file a panel kept in the file viewer of the window whose panel the person pressed",
  ],
  "gm:plugins:save-kept-file": [
    "window",
    "Saves a file a panel kept into Downloads on the computer whose window asked",
  ],
  "gm:cards:save-files": [
    "window",
    "Saves a card's files into one new folder in Downloads on the computer whose window asked",
  ],
  "gm:cards:save-task-files": [
    "window",
    "Saves a task's card files into one new folder in Downloads on the computer whose window asked",
  ],
  "gm:cards:open-task-folder": [
    "window",
    "Opens the folder Save all made for a task's files on the computer whose window asked",
  ],
  "gm:cards:open-saved-file": [
    "window",
    "Opens a saved card file on the computer whose window asked",
  ],
  "gm:secrets:export": [
    "credential",
    "Writes the Secrets' recovery file where the person chose; it holds what unlocks every secret",
  ],
  "gm:devices:screen-sharing": [
    "window",
    "Opens Screen Sharing from the window the person is using",
  ],
  "gm:app:open-external": [
    "window",
    "Opens a page in the browser of the computer whose window asked; the GM puts a link on a card",
  ],
  "gm:app:open-kept-files": [
    "window",
    "Shows the Kept working files folder on the GM's computer whose window asked",
  ],
  "gm:app:open-runbook-folder": [
    "window",
    "Shows a runbook's folder on the computer whose window asked",
  ],
  "gm:app:start-here": [
    "destructive",
    "Starts the app as this computer's own GM after the command it followed stopped",
  ],
  "gm:app:start-details": [
    "window",
    "Copies startup details or opens a public issue draft only from the window's notice",
  ],
  "gm:app:restart-command": [
    "destructive",
    "Ends by force and starts again the command whose GM does not answer, the GM's own run included",
  ],
  "gm:app:stop-command": [
    "destructive",
    "Stops the GM and studio a command started; the GM runs inside what it would stop, and every helper stops mid-work",
  ],
  "gm:app:reset": [
    "destructive",
    "Wipes this computer's HeyGM back to a fresh install; only the person's click in Settings and the system's own confirmation start it",
  ],
  "gm:app:quit": [
    "destructive",
    "Ends the window's program, and the GM with it where it runs there",
  ],
  "gm:keyboard:run": [
    "window",
    "A window command, such as the size keys, run in the window that asked; window-size sets the size itself",
  ],
  "gm:keyboard:save": [
    "window",
    "The keys installed in this computer's window, saved and installed whole there (docs/keyboard.md)",
  ],
  "gm:keyboard:panels": ["window", "The panels' commands the window installs with the catalog's"],
  "gm:keyboard:offer": [
    "window",
    "A key a panel's page offers, resolved only against a native press in that focused frame",
  ],
  "gm:keyboard:send": [
    "window",
    "A card question's send key, sent only against a native press in that focused frame",
  ],
  "gm:keyboard:letter-ran": ["window", "The window confirms it ran a single-letter shortcut"],
  "gm:keyboard:record": ["window", "Keyboard settings recording the person's own presses"],
  "gm:window:control": ["window", "The window's own minimize, maximize and close buttons"],
  "gm:window:browser-menu": [
    "window",
    "The window's own Copy, Paste and Select all for a right click on a task's page; only the person's pick acts",
  ],
  "gm:window:copy": [
    "window",
    "The card's Copy beside Annotate: the window's own copy command on the words the person selected",
  ],
  "gm:overlay:settings:set": [
    "window",
    "This computer's system-wide key for the card overlay, held by this computer's keyboard and set where the person presses it",
  ],
  "gm:overlay:ready": ["window", "The card overlay's page drew its card, so its panel shows"],
  "gm:overlay:hide": ["window", "The card overlay's page let go, so its panel goes"],
  "gm:overlay:hand-back": [
    "window",
    "The card overlay's message box handing the window's unsent message back as it goes",
  ],
  "gm:composer:take-kept": [
    "window",
    "The window taking into its empty box the words the card overlay kept when no window lent its message",
  ],
  "gm:composer:lent": [
    "window",
    "The window lending its unsent message to the card overlay as it opens",
  ],
  "gm:composer:keep": [
    "window",
    "The window giving back the card overlay's words it could not take because words were typed in its box as they came",
  ],
  "gm:overlay:wide": [
    "window",
    "The card overlay's panel widening to the display while its card is made large, and back",
  ],
  "gm:overlay:pointer": [
    "window",
    "Whether the pointer is over the overlay's card, so clicks elsewhere reach the app behind it",
  ],
  "gm:call:share": [
    "window",
    "The page holding a call telling this program's other pages how it stands, so each draws it",
  ],
  "gm:call:ask": [
    "window",
    "A page asking the page that holds the call to mute, end it or know the card it shows, and the holder passing a voice move or browser hand-off to the page whose card is in front",
  ],
  "gm:overlay:shape": [
    "window",
    "On Windows, the boxes the overlay's page draws, so clicks beside them reach the app behind it",
  ],
  "gm:app:choose-folder": ["window", "The system's folder picker on the computer the person is at"],
  "gm:app:save-picture": [
    "window",
    "Wrapped's save sheet on the computer the person is at, and the picture written where they chose",
  ],
  "gm:app:choose-file": [
    "window",
    "The system's picker for one file on the computer the person is at",
  ],
  "gm:files:choose": ["window", "The system's file picker on the computer the person is at"],
  "gm:voice:mic-access": ["window", "Whether this computer lets the app use its microphone"],
  "gm:cards:take-notified": [
    "window",
    "The card a click on this computer's notification asked to open",
  ],
  "gm:voice:open-mic-settings": ["window", "Opens this computer's own microphone settings"],
  "gm:voice:warm-up": ["window", "Loads this computer's voice model while the person talks"],
  "gm:voice:window-failure": [
    "window",
    "Keeps a failure of the window's own recognizer in the voice log",
  ],
  "gm:voice:transcribe": [
    "window",
    "One recording of the person's voice and its words, held in memory only",
  ],
  "gm:frames:mount": [
    "window",
    "The frame a card or panel draws in, served by the window's own program",
  ],
  "gm:frames:unmount": ["window", "Takes back a frame the window served"],
};

/**
 * Read the actual request schema, not a second inventory of settings: every
 * field of every argument, and of every variant of a union, so a selector's
 * object after it or a new variant cannot pass unclaimed. A selector
 * request (a choice, then its value) names its choices as fields.
 */
export function settingFields(request: { toJSONSchema: () => unknown }): string[] {
  type Node = {
    properties?: Record<string, { const?: unknown }>;
    enum?: unknown[];
    anyOf?: Node[];
    oneOf?: Node[];
    allOf?: Node[];
  };
  const schema = request.toJSONSchema() as { prefixItems?: Node[] };
  const items = schema.prefixItems ?? [];
  // A variant of a union keyed by its kind is a field of its own, kind=<its kind>.
  const fieldsOf = (node: Node): string[] => [
    ...Object.keys(node.properties ?? {}),
    ...(node.properties?.kind?.const !== undefined ? [`kind=${node.properties.kind.const}`] : []),
    ...[...(node.anyOf ?? []), ...(node.oneOf ?? []), ...(node.allOf ?? [])].flatMap(fieldsOf),
  ];
  const fields = [...new Set(items.flatMap(fieldsOf))];
  if (fields.length) return fields;
  return (items[0]?.enum ?? []).map(String);
}

export function uncoveredSettings(
  fields: string[],
  claimed: string[],
  exceptions: Record<string, ActionException> = {},
): string[] {
  return fields.filter((field) => !claimed.includes(field) && !exceptions[field]?.[1].trim());
}

/** Changing requests with neither a catalog line nor an excuse, or an excuse for a request that does not change. */
export function unaccountedChanges(
  changing: readonly string[],
  covered: ReadonlySet<string>,
  exceptions: Partial<Record<string, ActionException>>,
): string[] {
  return [
    ...changing.filter((channel) => !covered.has(channel) && !exceptions[channel]),
    ...Object.keys(exceptions).filter(
      (channel) => !changing.includes(channel) || covered.has(channel),
    ),
  ];
}

/** Excuses whose ground is outside the closed set, or that give no words. */
export function groundlessExcuses(
  exceptions: Partial<Record<string, readonly [string, string]>>,
): string[] {
  return Object.entries(exceptions)
    .filter(
      ([, excuse]) =>
        !excuse ||
        !(EXCEPTION_GROUNDS as readonly string[]).includes(excuse[0]) ||
        !excuse[1].trim(),
    )
    .map(([channel]) => channel);
}
