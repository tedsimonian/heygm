import type { BrowserCompareInput } from "../browser/comparePage";
import type {
  BrowserActInput,
  BrowserAnswer,
  BrowserCaptureInput,
  BrowserCloseInput,
  BrowserInspectInput,
  BrowserNavigateInput,
} from "../browser/helperCommands";
import type { BrowserPlayInput } from "../browser/playPage";
import type { AppToolOp, AppToolReply, BridgeToolSpec } from "./appToolCommands";
import type { AppToolWordsMode } from "./appToolWords";
import type { AssetsOp, AssetsReply } from "./assetCommands";
import type { FeedbackOp, FeedbackReply } from "./feedbackCommands";
import type { FilesOp, FilesReply } from "./fileCommands";
import type { LoadOp } from "./loadCommands";
import type { SecretsOp, SecretsReply } from "./secretsCommands";
import type { StopsOp, StopsReply } from "./stopCommands";

/**
 * What passes between the app and the command process that runs one
 * `heygm-<tool>-axi` command (docs/axi-commands.md, "The channel"). The app
 * starts the process for one command and sends `run`; the command's table
 * reaches the task's own tool only through `call`, which the app answers
 * for that one task; the process ends with `done`, carrying what the shell
 * prints and its exit code. Nothing here names a task: the app bound the
 * process to the task its key named before it started.
 */

/**
 * The header a request carries its key in: a task's key file is that one
 * header line, which the launcher's curl sends as it is. A request to
 * `heygm-axi` that carries it comes from a helper's shell and is
 * refused (docs/axi-commands.md, "HeyGM from your terminal").
 */
export const AXI_KEY_HEADER = "x-heygm-axi-key";

/** The task browser's operations a command may ask for: `HelperBrowser`'s, nothing more. */
export type BrowserOp =
  | "navigate"
  | "inspect"
  | "act"
  | "capture"
  | "close"
  | "pages"
  | "compare"
  | "play";

export type BrowserOpInput = {
  navigate: BrowserNavigateInput;
  inspect: BrowserInspectInput;
  act: BrowserActInput;
  capture: BrowserCaptureInput;
  close: BrowserCloseInput;
  pages: Record<string, never>;
  compare: BrowserCompareInput;
  play: BrowserPlayInput;
};

/** A browser answer as it crosses into the command process: never the picture's bytes. */
export type ChannelAnswer = Omit<BrowserAnswer, "image">;

/**
 * The integrations' operations a command may ask for (docs/integrations.md,
 * "How a helper reaches them"): the roster, one integration's actions,
 * one call, and one ask ahead - `IntegrationsService`'s, for this task, nothing more.
 */
export type IntegrationOp =
  | "integrations.list"
  | "integrations.show"
  | "integrations.call"
  | "integrations.ahead";

export type IntegrationOpInput = {
  "integrations.list": Record<string, never>;
  "integrations.show": { name: string };
  "integrations.call": { name: string; action: string; input: unknown; reason?: string };
  /** Ask ahead (docs/integrations.md, "Asking ahead"): the rows as the helper gave them. */
  "integrations.ahead": { rows: unknown };
};

/**
 * The inbox's operations its command may ask for (docs/integrations.md,
 * "The inbox"): drop one event and read the receipts after a cursor -
 * `InboxDoor`'s, nothing more.
 */
export type InboxOp = "inbox.note" | "inbox.receipts";

export type InboxOpInput = {
  "inbox.note": { text: string; requestId?: string; source?: string };
  "inbox.receipts": { after: number };
};

/**
 * What `heygm-axi` may ask of the app as the person
 * (docs/axi-commands.md, "HeyGM from your terminal"): one read of the
 * published contract, a channel's argument list, and the changes pushed
 * after a cursor - `CommandDoor`'s, nothing more.
 */
export type PersonOp = "person.request" | "person.channels" | "person.watch";

export type PersonOpInput = {
  "person.request": { channel: string; args: unknown[] };
  "person.channels": { channel?: string };
  "person.watch": { after?: string; waitMs: number; channels?: string[]; full?: boolean };
};

export type IntegrationChannelAnswer = {
  data?: Record<string, unknown>;
  text?: string;
  refused?: "refused" | "invalid";
};

/**
 * How the app answered one operation. Within the shell's own limit it is
 * the answer. Past it, the operation keeps running and its answer is kept
 * for the task's next command (`running`), which then gets it instead of
 * running (`earlier`), or hears that it still runs (`busy`): an action is
 * never sent twice.
 */
export type ChannelReply<Answer> =
  | { kind: "answer"; answer: Answer }
  | { kind: "running"; command: string }
  | { kind: "earlier"; command: string; answer: Answer }
  | { kind: "busy"; command: string };

export type BrowserReply = ChannelReply<ChannelAnswer>;
export type IntegrationReply = ChannelReply<IntegrationChannelAnswer>;
export type InboxReply = ChannelReply<IntegrationChannelAnswer>;
export type PersonReply = ChannelReply<IntegrationChannelAnswer>;

/** The app's first and only instruction to a command process. */
export type AxiRunMessage = {
  type: "run";
  /** The command's name as the shell ran it: `heygm-browser-axi`. */
  tool: string;
  argv: string[];
  /** Where the shell found it, for the home view's path. */
  bin: string;
  /** The working folder the shell ran it in. */
  cwd: string;
  /** The app's version, which every command answers to `-v`. */
  version: string;
  /** Bound tool specs for bridged app-tool commands (`heygm-task-axi`, etc.). */
  toolSpecs?: readonly BridgeToolSpec[];
  /** How served app-tool mentions render inside the command process (`"tools"` when omitted). */
  appToolWords?: AppToolWordsMode;
};

export type AxiCallMessage = {
  type: "call";
  id: number;
  /** The command as the helper named it (`click`), for the words of a kept answer. */
  command: string;
  op:
    | BrowserOp
    | IntegrationOp
    | InboxOp
    | PersonOp
    | SecretsOp
    | LoadOp
    | FilesOp
    | StopsOp
    | FeedbackOp
    | AssetsOp
    | AppToolOp;
  input: unknown;
};

export type AxiResultMessage = {
  type: "result";
  id: number;
  reply:
    | BrowserReply
    | IntegrationReply
    | SecretsReply
    | FilesReply
    | StopsReply
    | FeedbackReply
    | AssetsReply
    | AppToolReply;
};

export type AxiDoneMessage = { type: "done"; stdout: string; exitCode: number };

/** From the app to the command process. */
export type AxiParentMessage = AxiRunMessage | AxiResultMessage;

/** From the command process to the app. */
export type AxiChildMessage = AxiCallMessage | AxiDoneMessage;
