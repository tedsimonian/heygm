import { describe, expect, it } from "vitest";
import { CONVERSE_TEXT_MAX_CHARS } from "./cards";
import {
  CHANGE_PRESENTATIONS_SINCE,
  contractAccess,
  hasSince16,
  homeHearsWhileReading,
  MESSAGES_WHILE_READING,
  PLACED_WORK_SINCE,
  sideToUpdate,
  speaksChangePresentations,
  takesWork,
} from "./contractFeatures";
import {
  CORE_INVOKE_CHANNELS,
  CORE_PUSH_CHANNELS,
  HOME_CAPABILITIES,
  HOST_INVOKE_CHANNELS,
  INVOKE_CHANNELS,
  invokeContract,
  isViewInvokeChannel,
  PROTOCOL_VERSION,
  PUSH_CHANNELS,
  parseInvokeRequest,
  pushContract,
  VIEW_FLOOR,
  VIEW_INVOKE_CHANNELS,
  WORK_INVOKE_CHANNELS,
} from "./ipc";

// Settings Secrets and signed copy use the paired transport; rehearsal stays home.
const pairedSecretsChannels = [
  "gm:secrets:action",
  "gm:secrets:approvals",
  "gm:secrets:bring",
  "gm:secrets:decide",
  "gm:secrets:enroll",
  // Only the controlling computer's program can spend its setup confirmation.
  "gm:secrets:enroll-confirm",
  "gm:secrets:entry",
  "gm:secrets:history",
  "gm:secrets:keep",
  "gm:secrets:paired-copy",
  "gm:secrets:shown",
  "gm:secrets:view",
];

describe("ipc contract", () => {
  // Adding exact-update acknowledgements must not change the existing two-argument request.
  it("keeps legacy sighting arguments unchanged while adding a separate exact-update request", () => {
    expect(parseInvokeRequest("gm:cards:seen", ["card-findings", "offer-findings"])).toEqual([
      "card-findings",
      "offer-findings",
    ]);
    expect(() =>
      parseInvokeRequest("gm:cards:seen", ["card-findings", "offer-findings", "update-findings"]),
    ).toThrow();
    expect(
      parseInvokeRequest("gm:cards:seen-update", [
        "card-findings",
        "lifecycle-findings",
        "released-answer",
      ]),
    ).toEqual(["card-findings", "lifecycle-findings", "released-answer"]);
  });

  it("accepts a well-formed healthcheck response", () => {
    const parsed = invokeContract["gm:app:healthcheck"].response.parse({
      ok: true,
      version: "0.0.0",
      platform: "darwin",
      protocolVersion: PROTOCOL_VERSION,
      capabilities: [...HOME_CAPABILITIES],
    });
    expect(parsed.version).toBe("0.0.0");
    expect(parsed.protocolVersion).toBe(PROTOCOL_VERSION);
    expect(parsed.capabilities).toEqual(["connection"]);
  });

  it("reads a capability it does not know yet, so a newer home's list still parses", () => {
    const parsed = invokeContract["gm:app:healthcheck"].response.parse({
      ok: true,
      version: "0.0.0",
      platform: "darwin",
      protocolVersion: PROTOCOL_VERSION,
      capabilities: ["connection", "a-capability-from-later"],
    });
    expect(parsed.capabilities).toContain("a-capability-from-later");
  });

  it("makes the handshake carry a protocol version a client can compare", () => {
    expect(PROTOCOL_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
    // A response without it is not a healthcheck: a client that reads the
    // field must never see undefined instead of a version.
    const missing = invokeContract["gm:app:healthcheck"].response.safeParse({
      ok: true,
      version: "0.0.0",
      platform: "darwin",
    });
    expect(missing.success).toBe(false);
  });

  it("bounds a person turn by the limits the composer reads", () => {
    const at = "x".repeat(CONVERSE_TEXT_MAX_CHARS);
    const image = { mimeType: "image/png" as const, data: "iVBORw0KGgo=" };
    expect(parseInvokeRequest("gm:converse", [at])).toEqual([at]);
    expect(() => parseInvokeRequest("gm:converse", [`${at}x`])).toThrow();
    expect(() => parseInvokeRequest("gm:converse", [{ text: `${at}x` }])).toThrow();
    // A message takes a whole set, up to 25 MB of pictures together (docs/composer.md, "Paste and limits").
    const nine = Array.from({ length: 9 }, () => image);
    expect(parseInvokeRequest("gm:converse", [{ images: nine }])).toEqual([{ images: nine }]);
    const large = { mimeType: "image/png" as const, data: "A".repeat(6 * 1024 * 1024) };
    const fits = Array.from({ length: 5 }, () => large);
    expect(parseInvokeRequest("gm:converse", [{ images: fits }])).toEqual([{ images: fits }]);
    expect(() => parseInvokeRequest("gm:converse", [{ images: [...fits, large] }])).toThrow();
  });

  // The main message lent to the card overlay and handed back (docs/card-overlay.md, "The message
  // box") holds what the main box holds: a whole set, within the same 25 MB.
  it("lends a whole set of pictures to the card overlay and takes it back, within the budget", () => {
    const large = Buffer.alloc(4.5 * 1024 * 1024).toString("base64");
    const picture = (i: number, data: string) => ({
      id: `picture-${i}`,
      mimeType: "image/png" as const,
      data,
      name: `screen-${i + 1}.png`,
      preview: `data:image/png;base64,${data.slice(0, 16)}`,
    });
    const draftOf = (attachments: ReturnType<typeof picture>[]) => ({
      ask: 1,
      draft: {
        text: "Match all of these",
        pastes: [],
        attachments,
        lastSent: null,
        replacing: null,
      },
    });
    const nine = draftOf(Array.from({ length: 9 }, (_, i) => picture(i, "iVBORw0KGgo=")));
    // Five of 4.5 MB fit; a sixth takes them to 27 MB.
    const five = draftOf(Array.from({ length: 5 }, (_, i) => picture(i, large)));
    const six = draftOf(Array.from({ length: 6 }, (_, i) => picture(i, large)));
    for (const channel of ["gm:composer:lent", "gm:overlay:hand-back"] as const) {
      const request = invokeContract[channel].request;
      expect(request.parse([nine])).toEqual([nine]);
      expect(request.parse([five])).toEqual([five]);
      expect(request.safeParse([six]).success).toBe(false);
    }
  });

  it("allows four file pastes in turns and replies but refuses a fifth or oversized UTF-8 text", () => {
    const files = Array.from({ length: 4 }, () => ({ text: "x".repeat(78438) }));
    for (const [channel, args] of [
      ["gm:converse", [{ text: "look", files }]],
      ["gm:cards:reply", ["card-1", { text: "look", files }]],
    ] as const) {
      expect(parseInvokeRequest(channel, args)).toEqual(args);
      const prefix = channel === "gm:cards:reply" ? ["card-1"] : [];
      expect(() =>
        parseInvokeRequest(channel, [...prefix, { files: [...files, files[0]] }]),
      ).toThrow();
      expect(() =>
        parseInvokeRequest(channel, [
          ...prefix,
          { files: [{ text: "é".repeat(3 * 1024 * 1024) }] },
        ]),
      ).toThrow();
    }
  });

  it("parses a request once, for whichever transport carries it", () => {
    expect(parseInvokeRequest("gm:cards:act", ["card-1", "land", "chrome"])).toEqual([
      "card-1",
      "land",
      "chrome",
    ]);
    expect(() => parseInvokeRequest("gm:cards:act", ["card-1", "land"])).toThrow(
      "Rejected gm:cards:act: malformed request",
    );
  });

  it("names the field and its limit when an MCP server's name or Runs is too long", () => {
    // Settings showed "malformed request" for a name over 64
    // characters, and the GM's addition read the same words.
    const runs = "https://mcp.example.com/mcp";
    expect(() =>
      parseInvokeRequest("gm:integrations:add", [{ name: "n".repeat(65), runs }, { signIn: true }]),
    ).toThrow("Rejected gm:integrations:add: name is longer than 64 characters");
    expect(() =>
      parseInvokeRequest("gm:integrations:add", [{ name: "Docs", runs: "r".repeat(2049) }]),
    ).toThrow("Rejected gm:integrations:add: runs is longer than 2048 characters");
    expect(
      parseInvokeRequest("gm:integrations:add", [{ name: "n".repeat(64), runs: "r".repeat(2048) }]),
    ).toEqual([{ name: "n".repeat(64), runs: "r".repeat(2048) }]);
  });

  it("carries a click's submission beside act, close and reply as it comes", () => {
    // The core reads it leniently and only records it, so the wire never
    // refuses a choice over metadata (docs/card-evidence.md).
    const submission = { id: "gesture-0001", offerId: "offer-1" };
    const act = ["card-1", "go", "chrome", undefined, submission];
    expect(parseInvokeRequest("gm:cards:act", act)).toEqual(act);
    expect(parseInvokeRequest("gm:cards:close", ["card-1", { unreadable: true }])).toEqual([
      "card-1",
      { unreadable: true },
    ]);
    expect(parseInvokeRequest("gm:cards:reply", ["card-1", "Why?", submission])).toEqual([
      "card-1",
      "Why?",
      submission,
    ]);
  });

  it("preserves optional card action values, including falsy values", () => {
    for (const value of [{ planes: [{ speed: 0.5, tiltDeg: 42 }] }, null, false, 0, ""]) {
      const args = ["card-1", "use-settings", "frame", value];
      expect(parseInvokeRequest("gm:cards:act", args)).toEqual(args);
    }
  });

  it("carries the plugin host's reads and the mediated fetch seam on the core surface", () => {
    expect(invokeContract["gm:observe:live"].surface).toBe("core");
    expect(invokeContract["gm:plugins:fetch"].surface).toBe("core");
    expect(
      invokeContract["gm:plugins:fetch"].response.parse({
        ok: false,
        error: { code: "capability_not_granted", message: "none" },
      }),
    ).toMatchObject({ ok: false });
    expect(
      invokeContract["gm:plugins:fetch"].request.safeParse([
        {
          pluginId: "jira",
          alias: "jira",
          request: { path: "/x", headers: { Authorization: "b" } },
        },
      ]).success,
    ).toBe(false);
    expect(
      invokeContract["gm:frames:mount"].response.safeParse({ mountId: "m", url: "https://x/" })
        .success,
    ).toBe(false);
  });

  /**
   * Preferences are the CORE's (1.5.0): the theme and the rail layout are
   * the person's choices about the app, not details of one window, so a
   * fresh window profile cannot forget them and a client other than this
   * renderer can read them.
   */
  it("carries the person's preferences on the core surface, strictly shaped", () => {
    expect(invokeContract["gm:settings:appearance:get"].surface).toBe("core");
    expect(invokeContract["gm:settings:layout:get"].surface).toBe("core");
    expect(parseInvokeRequest("gm:settings:appearance:set", [{ theme: "light" }])).toEqual([
      { theme: "light" },
    ]);
    expect(() => parseInvokeRequest("gm:settings:appearance:set", [{ theme: "sepia" }])).toThrow(
      "malformed request",
    );
    expect(() =>
      parseInvokeRequest("gm:settings:appearance:set", [{ theme: "dark", scale: 2 }]),
    ).toThrow("malformed request");
    // A layout row written before Step 1 carries only the collapse record;
    // the two newer records default to empty rather than refusing the row.
    expect(
      parseInvokeRequest("gm:settings:layout:set", [{ collapsedPanels: { activity: false } }]),
    ).toEqual([{ collapsedPanels: { activity: false }, hiddenPanels: {}, placements: {} }]);
    expect(
      parseInvokeRequest("gm:settings:layout:set", [
        {
          collapsedPanels: {},
          hiddenPanels: { now: true },
          placements: { activity: { x: "right", y: "top" } },
        },
      ]),
    ).toEqual([
      {
        collapsedPanels: {},
        hiddenPanels: { now: true },
        placements: { activity: { x: "right", y: "top" } },
      },
    ]);
    expect(() =>
      parseInvokeRequest("gm:settings:layout:set", [
        { collapsedPanels: {}, placements: { activity: { x: "middle", y: "top" } } },
      ]),
    ).toThrow("malformed request");
    // The one value the host applies (1.6.0): a core channel and a core push
    // carrying the same shape, so the pushed value equals a fresh read.
    expect(invokeContract["gm:shell:preferences"].surface).toBe("core");
    expect(pushContract["gm:shell:preferences"].surface).toBe("core");
    expect(pushContract["gm:shell:preferences"].payload).toBe(
      invokeContract["gm:shell:preferences"].response,
    );
    expect(CORE_PUSH_CHANNELS).toContain("gm:shell:preferences");
    expect(() =>
      parseInvokeRequest("gm:settings:layout:set", [{ collapsedPanels: { activity: "no" } }]),
    ).toThrow("malformed request");
  });

  it("puts every channel on exactly one side of the core/host line", () => {
    expect(INVOKE_CHANNELS).toEqual(Object.keys(invokeContract));
    expect([...CORE_INVOKE_CHANNELS, ...HOST_INVOKE_CHANNELS].sort()).toEqual(
      [...INVOKE_CHANNELS].sort(),
    );
    const host = new Set<string>(HOST_INVOKE_CHANNELS);
    expect(CORE_INVOKE_CHANNELS.filter((channel) => host.has(channel))).toEqual([]);
  });

  /**
   * The host surface is the shell's own: the browser it opens links in, the
   * folder and file pickers, the whisper model it serves to the renderer, the login
   * item and the dock, what this app is on its Mac - the one holding
   * GM, or a view of another (docs/view.md) - with its one push, and
   * the window's keys, which belong to the Mac whose keyboard pressed them
   * (docs/keyboard.md), and the two buttons of the notice over a window
   * whose command stopped, which start this program again or quit it
   * (docs/run.md, "When the command stops"), and whether the window holds
   * words not yet sent, which an app following its home's version waits on
   * before it starts again (docs/view.md, "Following the home's version").
   * A window's dial for its home's check before a move is its own too, made
   * from the network of the Mac it runs on (docs/devices.md, "The Ready list").
   * Everything else is the core's, so a channel added without a deliberate
   * classification lands on the protocol - and fails here if that was wrong.
   */
  it("keeps the host surface to the shell's own affordances", () => {
    expect([...HOST_INVOKE_CHANNELS].sort()).toEqual([
      // The administrator password never crosses the paired channel (docs/required-actions.md).
      "gm:admin-step:read",
      "gm:admin-step:run",
      "gm:app:choose-file",
      "gm:app:choose-folder",
      "gm:app:open-external",
      "gm:app:open-kept-files",
      "gm:app:open-runbook-folder",
      "gm:app:quit",
      // Reset HeyGM quits this program and starts it again (docs/reset.md).
      "gm:app:reset",
      "gm:app:restart-command",
      // Wrapped's save sheet, on the window the person pressed Save picture in (docs/usage.md).
      "gm:app:save-picture",
      "gm:app:start-details",
      "gm:app:start-here",
      "gm:app:stop-command",
      // An approved plan: one call drawn in every page of this program, the card
      // overlay's panel included, and what those pages ask of the one holding it.
      "gm:call:ask",
      "gm:call:share",
      "gm:call:shared",
      "gm:cards:open-saved-file",
      "gm:cards:open-task-folder",
      // A card's file saved into the Downloads of the computer whose window
      // the person clicked Save in (docs/card-authoring.md, "Files for the person").
      "gm:cards:save-file",
      // Save all: every file of a card into one new folder in that computer's Downloads.
      "gm:cards:save-files",
      // The picture viewer's Save to Downloads, into that computer's Downloads.
      "gm:cards:save-picture",
      // Save all on a task's Files tab: every listed file of its cards into one new folder there
      // (docs/task-card-tabs.md, "The Files tab").
      "gm:cards:save-task-files",
      "gm:cards:saved-files",
      "gm:cards:saved-task-files",
      // The card a click on its notification asked this window to open (docs/view.md, "Notifications").
      "gm:cards:take-notified",
      // The file viewer's view of a card's file, served in a frame of this window's own until it
      // closes (docs/card-authoring.md, "Files for the person").
      "gm:cards:view-close",
      "gm:cards:view-file",
      "gm:cards:view-piece",
      // The window's unsent message lent to the card overlay, words the overlay kept with
      // no window to take them, and words the window gives back to be kept because it was
      // typed in as they came (docs/card-overlay.md, "The message box").
      "gm:composer:keep",
      "gm:composer:lent",
      "gm:composer:take-kept",
      // The controlling computer owns the file picker (docs/task-browser.md).
      "gm:devices:browser-files",
      // A move from a controlling window: only that computer's program may confirm the transfer of Secrets.
      "gm:devices:confirm-move",
      // Control it from here, once a home turned this computer's control back on: the window follows that grant, switching only itself (docs/view.md, "A computer that cannot control").
      "gm:devices:control-from-here",
      // Following along once this computer's GM's computer added it, at the first
      // launch (docs/view.md, "Following along").
      "gm:devices:follow-added",
      // The approved plan for several GMs on a desktop: the list this computer
      // keeps and the switch between them (docs/view.md, "Several GMs").
      "gm:devices:gms",
      "gm:devices:join",
      "gm:devices:join-at",
      "gm:devices:join-held",
      "gm:devices:leave",
      "gm:devices:local-tailscale:get",
      "gm:devices:local-tailscale:logout",
      "gm:devices:local-tailscale:set",
      // Sharing settings and what this computer reads of itself for Set up from your
      // GM's computer (docs/view.md, "Set up from your GM's computer").
      "gm:devices:open-sharing",
      "gm:devices:reach",
      // Try it under the Controlling row while out of reach (docs/view.md, "Out of reach: another address").
      "gm:devices:reach-at",
      "gm:devices:screen-sharing",
      "gm:devices:secret-recovery",
      "gm:devices:set-up-here",
      // Try again on a Mac whose work could not be set up (docs/view.md, "A Mac that runs work").
      "gm:devices:set-up-work",
      "gm:devices:show-gm",
      // Take over from the copy this Mac keeps (docs/devices.md, "Taking over").
      "gm:devices:take-over",
      "gm:devices:this-mac",
      "gm:files:choose",
      "gm:files:inspect",
      "gm:frames:alive",
      "gm:frames:focused",
      "gm:frames:mount",
      "gm:frames:unmount",
      // A game runs where the person looks at it; its files come through the core.
      "gm:game:editor-run",
      "gm:game:editor-run-close",
      "gm:keyboard:keymap",
      "gm:keyboard:letter-ran",
      "gm:keyboard:offer",
      "gm:keyboard:panels",
      "gm:keyboard:record",
      // An accepted plan: the key reminder's switch, this computer's own.
      "gm:keyboard:reminders",
      "gm:keyboard:reminders:set",
      "gm:keyboard:run",
      "gm:keyboard:save",
      "gm:keyboard:send",
      // An approved plan: the yes a person gives at a work computer's own window, which
      // that computer's helper keeps, so no home's protocol carries it.
      "gm:local-yes:work-answer",
      "gm:local-yes:work-end",
      "gm:local-yes:work-get",
      // An approved plan: the card overlay's switch and key, this computer's own,
      // and its panel's page; an accepted plan adds its message box's hand-back.
      "gm:overlay:hand-back",
      "gm:overlay:hide",
      "gm:overlay:pointer",
      "gm:overlay:ready",
      "gm:overlay:settings",
      "gm:overlay:settings:set",
      "gm:overlay:shape",
      "gm:overlay:start",
      "gm:overlay:wide",
      // A panel's kept file in the same viewer, and its Save into Downloads on the computer whose
      // window asked (docs/personal-panels.md, "Files a panel shows").
      "gm:plugins:save-kept-file",
      "gm:plugins:view-kept-file",
      // The save sheet for Secrets history, metadata only, on the window the
      // person chose it in (docs/secrets.md).
      "gm:secrets:export",
      "gm:update:unsent",
      "gm:voice:mic-access",
      "gm:voice:open-mic-settings",
      // This Mac's voice helper and the recordings the window hands it
      // (docs/architecture.md section 8).
      "gm:voice:recognizer",
      "gm:voice:transcribe",
      "gm:voice:warm-up",
      "gm:voice:window-failure",
      // The window's own menu for a right click on a task's page (docs/task-browser.md, "Copy").
      "gm:window:browser-menu",
      // The window's own buttons where the app draws them (design skill
      // readme, "One window on every desktop").
      "gm:window:control",
      // The card's Copy beside Annotate (docs/card-threads.md, "Pointing at a card").
      "gm:window:copy",
      // The window's fence, pushed back behind every push sent before it.
      "gm:window:fence",
      // How long this computer went untouched, for a card's seen report (src/main/presence.ts).
      "gm:window:idle",
      // Whether someone is at this computer, for the ambient music (src/main/presence.ts).
      "gm:window:presence",
      "gm:window:state",
    ]);
    const corePush = new Set<string>(CORE_PUSH_CHANNELS);
    expect(PUSH_CHANNELS.filter((channel) => !corePush.has(channel))).toEqual([
      // Desktop-only grouping leaves the paired core contract unchanged.
      "gm:events",
      // The window told to open the card a click on its notification asked for (docs/view.md, "Notifications").
      "gm:cards:notified",
      "gm:devices:this-mac",
      "gm:devices:gms",
      "gm:devices:local-tailscale",
      "gm:keyboard:command",
      // An accepted plan, piece 2: a movement key handed to the frame holding focus.
      "gm:keyboard:move",
      "gm:keyboard:taken",
      "gm:keyboard:keymap",
      "gm:keyboard:recorded",
      "gm:keyboard:reminders",
      "gm:keyboard:next",
      // An approved plan: the card overlay's switch, and its panel told to let go.
      "gm:overlay:settings",
      // An approved plan: the call on in another page, and an ask for the page holding it.
      "gm:call:shared",
      "gm:call:asked",
      "gm:overlay:leave",
      // An accepted plan: the window asked for its unsent message, given it back,
      // and told words are kept (docs/card-overlay.md, "The message box").
      "gm:composer:lend-ask",
      "gm:composer:hand-back",
      "gm:composer:kept",
      "gm:window:state",
      "gm:window:presence",
      "gm:window:fence",
      // An approved plan: the yes a work computer's own helper keeps, told to its window.
      "gm:local-yes:work",
    ]);
  });

  /**
   * What a paired view may ask over the connection (docs/connection.md):
   * what the person does on the stage of another Mac, the reads that draw
   * it, and the automation rules that run there (docs/automation.md). Every other core channel stays home's, so a channel added
   * without a deliberate classification is refused to views - and widening
   * this list fails here until it is meant.
   */
  it("lets a paired view ask every request but what stays on the GM's own computer", () => {
    for (const channel of CORE_INVOKE_CHANNELS)
      expect(["views", "home", "work"], channel).toContain(invokeContract[channel].reach);
    for (const channel of HOST_INVOKE_CHANNELS)
      expect("reach" in invokeContract[channel], channel).toBe(false);
    expect([...VIEW_INVOKE_CHANNELS].sort()).toEqual([
      "gm:accounts:add",
      "gm:accounts:allowance-reader",
      "gm:accounts:allowance-reader-check",
      "gm:accounts:budget",
      "gm:accounts:custom:address",
      "gm:accounts:custom:cancel",
      "gm:accounts:custom:check",
      "gm:accounts:custom:connect",
      "gm:accounts:custom:discover",
      "gm:accounts:custom:file",
      "gm:accounts:custom:file:set",
      "gm:accounts:custom:list",
      "gm:accounts:custom:prepare",
      "gm:accounts:custom:profiles",
      "gm:accounts:custom:recheck",
      "gm:accounts:custom:review",
      "gm:accounts:custom:save",
      "gm:accounts:keep-going",
      "gm:accounts:list",
      "gm:accounts:pin",
      "gm:accounts:remove",
      "gm:accounts:rename",
      "gm:accounts:set-enabled",
      "gm:accounts:sign-in",
      "gm:accounts:use-on",
      "gm:accounts:use-saved-reset",
      "gm:accounts:use-saved-resets",
      "gm:admin-step:home",
      "gm:app:first-run",
      "gm:app:first-run:studio-word",
      "gm:app:healthcheck",
      "gm:app:reset-scope",
      "gm:auth:cancel",
      "gm:auth:client-setups",
      "gm:auth:has-wsl",
      "gm:auth:install-client",
      "gm:auth:missing-clients",
      "gm:auth:prompt-reply",
      "gm:auth:providers",
      "gm:automation:apply",
      "gm:automation:delete",
      "gm:automation:history",
      "gm:automation:kept",
      "gm:automation:kept-check",
      "gm:automation:kept-forget",
      "gm:automation:kept-remove",
      "gm:automation:list",
      "gm:automation:notes",
      "gm:automation:notes-save",
      "gm:automation:pause-all",
      "gm:automation:preview",
      "gm:automation:save",
      "gm:automation:state",
      "gm:automation:watch-preview",
      "gm:batches:list",
      "gm:browser:ask",
      "gm:browser:input",
      "gm:browser:places",
      "gm:browser:private-sites",
      "gm:browser:private-sites:add",
      "gm:browser:private-sites:remove",
      "gm:browser:reopen",
      "gm:browser:return",
      "gm:browser:sign-ins",
      "gm:browser:sign-ins:automatic",
      "gm:browser:sign-ins:remove",
      "gm:browser:sign-ins:remove-all",
      "gm:browser:size",
      "gm:browser:stop",
      "gm:browser:take",
      "gm:browser:unwatch",
      "gm:browser:watch",
      "gm:call:audio",
      "gm:call:card",
      "gm:call:end",
      "gm:call:moved",
      "gm:call:output",
      "gm:call:shown",
      "gm:call:start",
      "gm:card-link-input:card",
      "gm:card-link-input:counts",
      "gm:card-link-input:remove",
      "gm:card-links:card",
      "gm:card-links:create",
      "gm:card-links:end",
      "gm:card-links:get",
      "gm:card-links:preview",
      "gm:card-links:show-decision",
      "gm:card-links:update",
      "gm:cards:act",
      "gm:cards:close",
      "gm:cards:data",
      "gm:cards:draft",
      "gm:cards:drafts",
      "gm:cards:file",
      "gm:cards:library",
      "gm:cards:list",
      "gm:cards:log",
      "gm:cards:media",
      "gm:cards:minimize",
      "gm:cards:note-done",
      "gm:cards:open-page",
      "gm:cards:past",
      "gm:cards:picture",
      "gm:cards:places",
      "gm:cards:reply",
      "gm:cards:review-models",
      "gm:cards:seen",
      "gm:cards:seen-update",
      "gm:cards:show",
      "gm:cards:show-past",
      "gm:cards:thread",
      "gm:cards:typeface",
      "gm:claude-policy:get",
      "gm:computers:directions",
      "gm:computers:presence",
      "gm:computers:resources",
      "gm:conversation:last-turn",
      "gm:conversation:state",
      "gm:conversation:take-back",
      "gm:conversation:thread",
      "gm:converse",
      "gm:decisions:key:remove",
      "gm:decisions:key:set",
      "gm:decisions:use:set",
      "gm:devices:add",
      "gm:devices:added-address:add",
      "gm:devices:added-address:remove",
      "gm:devices:address:set",
      "gm:devices:addresses",
      "gm:devices:app-follow",
      "gm:devices:carry-on",
      "gm:devices:change-address",
      "gm:devices:custom:address",
      "gm:devices:custom:cancel",
      "gm:devices:custom:check",
      "gm:devices:custom:connect",
      "gm:devices:custom:discover",
      "gm:devices:custom:profiles",
      "gm:devices:custom:recheck",
      "gm:devices:custom:review",
      "gm:devices:custom:save",
      // Fix it on a Mac's row, and what a Mac's window found of its work (docs/devices.md, "A Mac that has not finished setting up").
      "gm:devices:fix-work",
      "gm:devices:fold",
      "gm:devices:forge-sign-in",
      "gm:devices:forge-sign-in-browser",
      "gm:devices:forge-sign-in-cli",
      "gm:devices:forge-sign-in-key",
      "gm:devices:forge-sign-out",
      "gm:devices:hours",
      "gm:devices:invite",
      "gm:devices:keep",
      "gm:devices:list",
      "gm:devices:mac-prompt",
      "gm:devices:nearby",
      "gm:devices:own-name",
      "gm:devices:phone-tailscale",
      "gm:devices:push",
      "gm:devices:remove",
      "gm:devices:rename",
      "gm:devices:restart",
      "gm:devices:runs-on",
      "gm:devices:set-ability",
      "gm:devices:set-hours",
      "gm:devices:set-scheduler",
      "gm:devices:shown",
      "gm:devices:sign-in",
      "gm:devices:sign-in:answer",
      "gm:devices:sign-in:cancel",
      "gm:devices:sign-ins",
      "gm:devices:sign-out",
      "gm:devices:stop",
      "gm:devices:stop-command",
      "gm:devices:tailscale:devices",
      "gm:devices:tailscale:get",
      "gm:devices:tailscale:logout",
      "gm:devices:tailscale:set",
      "gm:devices:try-again",
      "gm:devices:update",
      "gm:devices:update-app",
      "gm:devices:update-later",
      "gm:devices:work-setup",
      "gm:feed:recent",
      "gm:forges:cancel",
      "gm:forges:changes",
      "gm:forges:commit-identity",
      "gm:forges:list",
      "gm:forges:projects",
      "gm:forges:projects-listed",
      "gm:forges:sign-in",
      "gm:forges:sign-in-browser",
      "gm:forges:sign-in-cli",
      "gm:forges:sign-in-key",
      "gm:forges:sign-out",
      "gm:game:bills",
      "gm:game:change",
      "gm:game:decide",
      "gm:game:diaries",
      "gm:game:diary-picture",
      "gm:game:editor",
      "gm:game:editor-picture",
      "gm:game:editor-run-files",
      "gm:game:editor-save",
      "gm:game:editors",
      "gm:game:first-version",
      "gm:game:fix-note",
      "gm:game:fresh-choices",
      "gm:game:list",
      "gm:game:mail",
      "gm:game:mail-gather",
      "gm:game:mail-save",
      "gm:game:memory",
      "gm:game:name",
      "gm:game:notebook",
      "gm:game:open",
      "gm:game:page-file",
      "gm:game:picture",
      "gm:game:remember",
      "gm:game:round-answer",
      "gm:game:rounds",
      "gm:game:small-change",
      "gm:game:start",
      // docs/view.md, Settings on a view: the command owns startup, but Dock stays local.
      "gm:home-login:get",
      "gm:home-login:set",
      "gm:home-move:cancel",
      "gm:home-move:look-for-space",
      "gm:home-move:now",
      "gm:home-move:ready",
      "gm:home-move:start",
      "gm:home-move:start-here",
      "gm:home-reset:start",
      "gm:home-update:channel",
      "gm:home-update:check",
      "gm:home-update:install",
      "gm:home-update:later",
      "gm:home-update:status",
      "gm:integrations:add",
      "gm:integrations:check",
      "gm:integrations:client",
      "gm:integrations:configure",
      "gm:integrations:discord",
      "gm:integrations:forget-place",
      "gm:integrations:group-rule",
      "gm:integrations:inbox-link",
      "gm:integrations:list",
      // An approved plan, part 2: the answer to a sign-in that came back as another Google account.
      "gm:integrations:other-account",
      "gm:integrations:places",
      "gm:integrations:remove",
      "gm:integrations:rule",
      "gm:integrations:secret",
      "gm:integrations:sign-in",
      "gm:integrations:sign-in-again",
      "gm:integrations:sign-in-cancel",
      "gm:integrations:sign-in-page",
      "gm:integrations:sign-in-return",
      "gm:knowledge:collections",
      "gm:knowledge:concepts",
      "gm:knowledge:direction",
      "gm:knowledge:direction:set",
      "gm:knowledge:directions",
      "gm:knowledge:enabled",
      "gm:knowledge:entry",
      "gm:knowledge:findings",
      "gm:knowledge:graph",
      "gm:knowledge:refs",
      "gm:knowledge:uses",
      "gm:live-voice:key:remove",
      "gm:live-voice:key:set",
      "gm:models:available",
      "gm:models:check",
      "gm:models:reasoning:persistent:set",
      "gm:models:reasoning:set",
      "gm:models:slots",
      "gm:models:slots:reset",
      "gm:models:slots:set",
      "gm:models:speed:set",
      // An approved plan: a paired window reads back a picture the person sent.
      "gm:pictures:sent",
      // Game tests are asked about and set up from any window the person controls (docs/playtest.md).
      "gm:playtest:answer",
      "gm:playtest:forget",
      "gm:playtest:get",
      "gm:playtest:judge",
      "gm:playtest:look",
      "gm:playtest:place",
      // A phone draws the app's own panels the computer shows.
      "gm:plugins:allow",
      "gm:plugins:app-panel-files",
      "gm:plugins:app-panels",
      // A plan, "Your panels, in every window": a panel asks the GM from any window.
      "gm:plugins:ask-again",
      "gm:plugins:ask-gm",
      "gm:plugins:db",
      "gm:plugins:fetch",
      "gm:plugins:files",
      "gm:plugins:integrations",
      "gm:plugins:invoke",
      // A panel's kept file, read by the window whose panel page the person pressed, as
      // `gm:cards:file` is (docs/personal-panels.md, "Files a panel shows").
      "gm:plugins:kept-file",
      "gm:plugins:library",
      "gm:plugins:off-panels",
      "gm:plugins:personal:list",
      "gm:plugins:personal:mounts",
      // A panel the person pressed in from any window may start sound on its later loads
      // (docs/live-prototype-security.md, "Sound").
      "gm:plugins:pressed",
      "gm:plugins:remove",
      "gm:plugins:retry",
      // The person asked why the Batches panel on another device shows no Start or Pause:
      // a panel's granted setting change from any window (panel-settings-from-a-view).
      "gm:plugins:settings:change",
      "gm:plugins:update",
      "gm:policy:get",
      "gm:projects:list",
      "gm:projects:rename",
      "gm:projects:suggest-tags",
      "gm:projects:tag-check",
      "gm:projects:tag-checks",
      "gm:projects:tags",
      "gm:quota:models",
      "gm:quota:opened",
      "gm:quota:refresh",
      "gm:quota:snapshot",
      "gm:repos:apply-file-settings",
      "gm:repos:batch-answer",
      "gm:repos:batch-control",
      "gm:repos:configure",
      "gm:repos:folder",
      "gm:repos:folder:set",
      "gm:repos:list",
      "gm:repos:move",
      "gm:repos:removal",
      "gm:repos:remove",
      "gm:repos:setup",
      "gm:retention:delete-outside",
      "gm:retention:kept-files:computers",
      "gm:retention:kept-files:get",
      "gm:retention:kept-files:remove",
      "gm:retention:kept-files:set",
      "gm:retention:purge",
      "gm:retention:scope",
      "gm:runbooks:files",
      "gm:runbooks:read",
      ...pairedSecretsChannels,
      "gm:settings:appearance:get",
      "gm:settings:cost-limit:get",
      "gm:settings:cost-limit:set",
      "gm:settings:current",
      "gm:settings:decisions",
      "gm:settings:decisions:set",
      "gm:settings:gm-account:get",
      "gm:settings:gm-account:set",
      "gm:settings:gm-model:get",
      "gm:settings:gm-model:set",
      "gm:settings:hooks:change",
      "gm:settings:hooks:file",
      "gm:settings:hooks:get",
      "gm:settings:image-generation:get",
      "gm:settings:image-generation:set",
      "gm:settings:layout:get",
      "gm:settings:listings:get",
      "gm:settings:live-voice",
      "gm:settings:live-voice:set",
      "gm:settings:live-voice:style",
      "gm:settings:local-orchestrator:get",
      "gm:settings:local-orchestrator:set",
      "gm:settings:notifications:get",
      "gm:settings:notifications:set",
      "gm:settings:own-list:get",
      "gm:settings:own-list:join",
      "gm:settings:own-list:remove",
      "gm:settings:own-themes:get",
      "gm:settings:paid-job-limit:get",
      "gm:settings:paid-job-limit:set",
      "gm:settings:panels:set",
      "gm:settings:personal-resources:get",
      "gm:settings:personal-resources:set",
      "gm:settings:project-panels:apply",
      "gm:settings:project-panels:get",
      "gm:settings:project-panels:set",
      "gm:settings:routing:get",
      "gm:settings:routing:set",
      "gm:settings:runbooks:add",
      "gm:settings:runbooks:apply",
      "gm:settings:runbooks:copy",
      "gm:settings:runbooks:get",
      "gm:settings:runbooks:remove",
      "gm:settings:runbooks:set",
      "gm:settings:sharing:ask",
      "gm:settings:sharing:get",
      "gm:settings:sharing:phone",
      "gm:settings:sharing:preview",
      "gm:settings:sharing:report",
      "gm:settings:sharing:report-preview",
      "gm:settings:sharing:set",
      "gm:settings:sharing:viewed",
      "gm:settings:studio-actions:get",
      "gm:settings:studio-actions:set",
      "gm:settings:studio-grouping:get",
      "gm:settings:studio-grouping:set",
      "gm:settings:summary-point:get",
      "gm:settings:summary-point:set",
      "gm:settings:usage-connection:get",
      "gm:settings:usage-connection:remove",
      "gm:settings:usage-connection:save",
      "gm:settings:web-search:add",
      "gm:settings:web-search:get",
      "gm:settings:web-search:remove",
      "gm:settings:web-search:set",
      "gm:shell:preferences",
      "gm:sql:query",
      "gm:standby:keep-home",
      "gm:standby:keep-secrets",
      "gm:standby:list",
      "gm:standby:name",
      "gm:standby:other-home",
      "gm:standby:ready",
      "gm:star:get",
      "gm:star:opened",
      "gm:story:book",
      "gm:story:check",
      "gm:story:on-purpose",
      "gm:story:outline:save",
      "gm:story:page:approve",
      "gm:story:page:remove",
      "gm:story:page:save",
      "gm:story:pages:build",
      "gm:story:shelf",
      "gm:story:sort",
      "gm:story:suggestion:answer",
      "gm:story:taste",
      "gm:story:write",
      "gm:story:writer:get",
      "gm:story:writer:set",
      "gm:studio:counts",
      "gm:task:abort",
      "gm:task:close-done",
      "gm:task:delete",
      "gm:task:interrupt",
      "gm:task:leave-out",
      "gm:task:move",
      "gm:task:move-options",
      // A paired phone pins a task to the top of Tasks as the Mac does.
      "gm:task:pin",
      "gm:task:run",
      "gm:task:steer",
      "gm:task:switch-effort",
      "gm:task:switch-model",
      "gm:task:switch-options",
      "gm:task:tags",
      // Your asks (docs/task-board.md): another computer's board draws the view as the home's does.
      "gm:tasks:asks",
      "gm:tasks:board",
      "gm:tasks:branches",
      "gm:tasks:detail",
      "gm:tasks:helper",
      "gm:tasks:helper:live",
      "gm:tasks:helper:picture",
      "gm:tasks:helper:result",
      "gm:tasks:keys",
      "gm:tasks:opened",
      "gm:tasks:search",
      "gm:usage:reporting",
      "gm:usage:summary",
      "gm:usage:task-costs",
      "gm:usage:tasks",
      "gm:usage:tools",
      "gm:usage:wrapped",
      "gm:view:answer",
      "gm:view:tailscale",
      "gm:window:front",
      "gm:window:someone-here",
    ]);
  });

  /**
   * What a computer that runs work asks about a conversation it holds
   * (src/shared/work.ts): one request per tool callback - the change and
   * artifact tools among them, which the home does with its own sign-in,
   * the knowledge pair, which reads and writes the home's knowledge, and
   * the integrations requests, which the integrations command asks, the files
   * pair, which the files command asks (docs/files.md), and the
   * shared-card pair that reads one card and corrects a required action's
   * words (docs/card-threads.md "Shared cards"), the start of a
   * program its helper needs (docs/programs.md) - a card picture, a
   * job's end, the numbered events, what a task's browser there tells the
   * home, the private sites list and the home's browser engine key it reads,
   * an unsafe data reader's integrations and web reads, which the home answers
   * under the reader's own fences (docs/agents-reach.md, "An unsafe data
   * reader"), what a bare task command shows of its task and the person's
   * conversation in a review window (docs/axi-commands.md), and nothing a view
   * or the window asks.
   */
  it("lets a computer that runs work ask only the work requests", () => {
    expect([...WORK_INVOKE_CHANNELS].sort()).toEqual([
      "gm:work:action-gate",
      "gm:work:ask-integrations-ahead",
      "gm:work:browser",
      "gm:work:browser-event",
      "gm:work:browser-frame",
      "gm:work:browser-policy",
      "gm:work:browser-sign-in",
      "gm:work:card",
      "gm:work:card-refused",
      "gm:work:check-change",
      "gm:work:close-card",
      "gm:work:conversation",
      "gm:work:copy-file",
      "gm:work:download-artifact",
      "gm:work:events",
      "gm:work:files",
      "gm:work:followup",
      "gm:work:github-read",
      "gm:work:github-write",
      "gm:work:handover-file",
      "gm:work:image-choice",
      "gm:work:image-paid",
      "gm:work:image-usage",
      "gm:work:integrations",
      "gm:work:job-exit",
      "gm:work:knowledge",
      "gm:work:media",
      "gm:work:open-change",
      "gm:work:persistent",
      "gm:work:persistent-note",
      "gm:work:picture",
      "gm:work:policy",
      "gm:work:prepare-change",
      "gm:work:private-sites",
      "gm:work:progress",
      "gm:work:read-card",
      "gm:work:read-workflow",
      "gm:work:reader-integrations",
      "gm:work:reader-use-integration",
      "gm:work:record-knowledge",
      "gm:work:reply",
      "gm:work:report",
      "gm:work:revise-required-action",
      "gm:work:secret-ask",
      "gm:work:secret-bring",
      "gm:work:secret-take",
      "gm:work:secret-use",
      "gm:work:secrets",
      "gm:work:show-merge-card",
      "gm:work:sign-in",
      "gm:work:sign-ins",
      "gm:work:silent",
      "gm:work:speed",
      "gm:work:speed-note",
      "gm:work:sql",
      "gm:work:start-program",
      "gm:work:tailscale",
      "gm:work:task-command-facts",
      "gm:work:tasks",
      "gm:work:typeface",
      "gm:work:use-integration",
      "gm:work:web-read",
      "gm:work:web-search-choice",
      "gm:work:web-search-service",
      "gm:work:web-search-usage",
    ]);
    for (const channel of WORK_INVOKE_CHANNELS)
      expect(VIEW_INVOKE_CHANNELS as readonly string[]).not.toContain(channel);
  });

  // A plan, the person's answer one_rule=every-view: a view asks everything but
  // what stays with the GM's own computer: its Secrets and own hardware. Piece 2
  // brings its devices and Knowledge to every view; piece 3 moves a task's browser to every
  // view: watched, sized and driven from any window.
  it("keeps on the GM's computer only what is that computer's own", () => {
    const stays = CORE_INVOKE_CHANNELS.filter(
      (channel) => invokeContract[channel].reach === "home",
    );
    const views = new Set<string>(VIEW_INVOKE_CHANNELS);
    expect(stays.length).toBeGreaterThan(0);
    for (const channel of stays) expect(views.has(channel), channel).toBe(false);
    for (const prefix of ["gm:voice:status", "gm:secrets:rehearse"])
      expect(stays.filter((channel) => channel === prefix)).toEqual([prefix]);
    for (const channel of [
      "gm:browser:watch",
      "gm:browser:size",
      "gm:browser:input",
      "gm:browser:take",
      "gm:browser:ask",
      "gm:browser:return",
      // Point at's outline read: a view on another computer marks the picture it already has.
      "gm:browser:places",
    ])
      expect(views.has(channel), channel).toBe(true);
    // Each signed-in Settings read a view of any GM opens.
    for (const channel of [
      "gm:accounts:list",
      "gm:settings:routing:get",
      "gm:repos:list",
      "gm:devices:list",
      "gm:knowledge:enabled",
    ])
      expect(views.has(channel), channel).toBe(true);
  });

  // An earlier task's accepted Secrets boundary (docs/secrets.md, "Remote decisions"): a view asks only
  // the Secrets requests every paired view asks, whatever started its GM. An earlier task's
  // approved plan, part 1, adds Settings -> Secrets ("From a window on another computer"); a use's
  // rehearsal stays on the GM's computer.
  it("keeps a Secrets use's rehearsal on the GM's computer", () => {
    const secrets = CORE_INVOKE_CHANNELS.filter((channel) => channel.startsWith("gm:secrets:"));
    const home = secrets.filter((channel) => invokeContract[channel].reach === "home");
    expect(home.length).toBeGreaterThan(0);
    for (const channel of home) expect(isViewInvokeChannel(channel), channel).toBe(false);
    expect(secrets.filter((one) => invokeContract[one].reach === "views").sort()).toEqual([
      ...pairedSecretsChannels,
    ]);
  });
});

describe("the version rule (docs/contract.md)", () => {
  it("answers everything to the home's own major, and only reads to any other", () => {
    expect(contractAccess("3.4.1", "3.0.0")).toBe("full");
    expect(contractAccess("3.0.0", "3.9.2")).toBe("full");
    expect(contractAccess("2.17.0", "3.0.0")).toBe("read");
    expect(contractAccess("1.99.0", "3.0.0")).toBe("read");
    expect(contractAccess("0.1.0", "3.0.0")).toBe("read");
    expect(contractAccess("4.0.0", "3.9.2")).toBe("read");
  });

  it("reads a version it cannot parse as reads only", () => {
    for (const version of ["", "3", "3.0", "v3.0.0", "3.0.0-alpha.1", "x.0.0"])
      expect(contractAccess(version, "3.0.0")).toBe("read");
  });

  it("lets a computer that runs work take new work only on the home's own major", () => {
    expect(takesWork("3.4.1", "3.0.0")).toBe(true);
    expect(takesWork("3.0.0", "3.9.2")).toBe(true);
    // An earlier task L: a computer that runs work must update across a major (an earlier task keeps it strict).
    expect(contractAccess("2.17.0", "3.0.0")).toBe("read");
    expect(takesWork("2.17.0", "3.0.0")).toBe(false);
    expect(takesWork("4.0.0", "3.9.2")).toBe(false);
    for (const version of ["", "3", "v3.0.0", "3.0.0-alpha.1"])
      expect(takesWork(version, "3.0.0")).toBe(false);
    expect(takesWork(PROTOCOL_VERSION)).toBe(true);
  });

  it("gives work only to a computer that speaks the contract placed work began at, or later", () => {
    const [major, minor] = PLACED_WORK_SINCE.split(".").map(Number);
    expect(takesWork(PLACED_WORK_SINCE, PLACED_WORK_SINCE)).toBe(true);
    expect(takesWork(`${major}.${(minor ?? 0) + 3}.0`, PLACED_WORK_SINCE)).toBe(true);
    if (minor) expect(takesWork(`${major}.${minor - 1}.9`, `${major}.${minor + 1}.0`)).toBe(false);
  });

  // The person's direction A: a floor for every view while work computers stay strict,
  // in both directions ("Yes, both directions").
  it("lets a view change things from the home's floor up to the home's major, and work only on its own", () => {
    const home = { homeFloor: 11 };
    expect(contractAccess("11.0.0", "12.0.0", home)).toBe("full");
    expect(contractAccess("12.3.0", "12.0.0", home)).toBe("full");
    expect(contractAccess("10.1.0", "12.0.0", home)).toBe("read");
    // The same versions as work: the strict same-major rule.
    expect(contractAccess("11.0.0", "12.0.0")).toBe("read");
    // A newer view against an older home: only when the floor its hello said reaches that home.
    expect(contractAccess("13.0.0", "12.0.0", { ...home, clientFloor: 12 })).toBe("full");
    expect(contractAccess("13.0.0", "12.0.0", { ...home, clientFloor: 11 })).toBe("full");
    expect(contractAccess("13.0.0", "12.0.0", { ...home, clientFloor: 13 })).toBe("read");
    expect(contractAccess("13.0.0", "12.0.0", home)).toBe("read");
    for (const version of ["", "12", "v12.0.0", "12.0.0-alpha.1"])
      expect(contractAccess(version, "12.0.0", { ...home, clientFloor: 0 })).toBe("read");
  });

  it("names the side a view outside the window updates", () => {
    expect(sideToUpdate("read", "11.0.0", "13.0.0")).toBe("this");
    expect(sideToUpdate("read", "13.0.0", "11.0.0")).toBe("home");
    expect(sideToUpdate("full", "11.0.0", "12.0.0")).toBeNull();
    expect(sideToUpdate("read", "x", "12.0.0")).toBeNull();
  });

  // A view reading only keeps its message box on when the home hears its words.
  it("lets a view reading only message a home that lists the change, or one on a newer major", () => {
    expect(homeHearsWhileReading("13.0.0", [MESSAGES_WHILE_READING], "15.0.0")).toBe(true);
    // The next major folds every name this view's major lists, so it is not named any more.
    expect(homeHearsWhileReading("16.0.0", [], "15.2.0")).toBe(true);
    // Major 16 folded the name in, so a view on a later major reads that home by its number.
    expect(homeHearsWhileReading("16.0.0", [], "17.0.0")).toBe(true);
    expect(homeHearsWhileReading("13.4.0", [], "15.0.0")).toBe(false);
    expect(homeHearsWhileReading("15.1.0", null, "15.0.0")).toBe(false);
    // Before the home's welcome there is no version or list to trust.
    expect(homeHearsWhileReading(undefined, undefined, "15.0.0")).toBe(false);
  });

  // Major 16 folded its named additions in and kept views, so a side on major 15 is still read by the names it lists.
  it("reads an addition folded into major 16 by the other side's version, or by its list on major 15", () => {
    expect(hasSince16("16.0.0", [], "card-files")).toBe(true);
    expect(hasSince16("17.2.0", null, "card-files")).toBe(true);
    expect(hasSince16("15.0.0", ["card-files"], "card-files")).toBe(true);
    expect(hasSince16("15.9.0", ["font-choice"], "card-files")).toBe(false);
    expect(hasSince16("15.9.0", [], "card-files")).toBe(false);
    // Before the other side's hello or welcome there is no version or list to trust.
    expect(hasSince16(undefined, undefined, "card-files")).toBe(false);
    expect(hasSince16(null, null, "card-files")).toBe(false);
  });

  it("measures a view against this contract's own floor when the home names none", () => {
    expect(contractAccess(`${VIEW_FLOOR}.0.0`, PROTOCOL_VERSION, {})).toBe("full");
    expect(contractAccess(`${VIEW_FLOOR - 1}.0.0`, PROTOCOL_VERSION, {})).toBe("read");
  });

  it("measures against this contract when no home version is given", () => {
    expect(contractAccess(PROTOCOL_VERSION)).toBe("full");
    const [major] = PROTOCOL_VERSION.split(".");
    expect(contractAccess(`${Number(major) - 1}.0.0`)).toBe("read");
    expect(contractAccess(`${Number(major) + 1}.0.0`)).toBe("read");
  });
});

// An earlier task F8: already published computers do not advertise a channel they never had.
it("gates shared stories above every previously published 8.x version", () => {
  for (const version of ["8.7.0", "8.8.0", "8.9.0", "8.10.0", "8.11.0", "8.12.0"])
    expect(speaksChangePresentations(version)).toBe(false);
  expect(speaksChangePresentations(CHANGE_PRESENTATIONS_SINCE)).toBe(true);
  expect(speaksChangePresentations(PROTOCOL_VERSION)).toBe(true);
});
