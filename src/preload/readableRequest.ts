import { COMPUTER, HOME } from "@shared/deviceNames";
import * as m from "@shared/i18n/messages.generated";
import { ZodError } from "zod";

const SIGN_IN_FALLBACK = "Could not sign in to this account. Please try again.";
// The binding's own words already say why the sign-in did not finish.
const INTEGRATION_SIGN_IN = {
  fallback: "Could not sign in. Please try again.",
  prefix: "",
} as const;

const APPEARANCE_SAVE = {
  fallback: "Could not save this setting. Please try again.",
  prefix: "Could not save this setting: ",
} as const;

// A card's Save all and a task's Files tab Save all fail in the same words.
const SAVE_FILES = {
  fallback: "Could not save these files. Please try again.",
  prefix: "",
} as const;

const PROJECT_CHANGE = {
  fallback: "Could not save this project change. Please try again.",
  prefix: "",
} as const;

const UPDATE_CHANNEL = {
  fallback: "Could not save the update channel. Please try again.",
  prefix: "",
} as const;

const REASONING_SAVE = {
  fallback: "Could not save reasoning. Please try again.",
  prefix: "",
} as const;

// Only requests whose caught rejection is shown directly to the person.
// Other channels retain their existing error contract.
export const REQUEST_COPY = {
  "gm:update:channel": UPDATE_CHANNEL,
  // The GM's computer's channel, changed from a window that controls it.
  "gm:home-update:channel": UPDATE_CHANNEL,
  "gm:models:speed:set": {
    fallback: "Could not save the helpers' speed. Please try again.",
    prefix: "",
  },
  "gm:models:reasoning:set": REASONING_SAVE,
  // Persistent is a reasoning choice too, saved on its own channel.
  "gm:models:reasoning:persistent:set": REASONING_SAVE,
  "gm:automation:save": {
    fallback: "Could not save this automation. Please try again.",
    prefix: "",
  },
  "gm:automation:notes-save": {
    fallback: "Could not save these notes. Please try again.",
    prefix: "",
  },
  "gm:automation:apply": { fallback: m.projectFilesApplyFailed(), prefix: "" },
  "gm:automation:state": {
    fallback: "Could not change this automation. Please try again.",
    prefix: "",
  },
  "gm:game:open": { fallback: m.gameLoadFailed(), prefix: "" },
  "gm:game:start": { fallback: m.gameStartFailed(), prefix: "" },
  "gm:game:change": { fallback: m.gameSaveFailed(), prefix: "" },
  "gm:game:memory": { fallback: m.gameMemoryUnreadable(), prefix: "" },
  "gm:game:remember": { fallback: m.gameSaveFailed(), prefix: "" },
  "gm:game:notebook": { fallback: m.gameDecisionsUnreadable(), prefix: "" },
  "gm:game:decide": { fallback: m.gameDecisionFailed(), prefix: "" },
  "gm:game:first-version": { fallback: m.gameStartFailed(), prefix: "" },
  "gm:game:small-change": { fallback: m.gameStartFailed(), prefix: "" },
  "gm:game:fix-note": { fallback: m.gameStartFailed(), prefix: "" },
  "gm:game:round-answer": { fallback: m.gameStartFailed(), prefix: "" },
  "gm:game:mail": { fallback: m.gameMailUnreadable(), prefix: "" },
  "gm:game:mail-save": { fallback: m.gameSaveFailed(), prefix: "" },
  "gm:game:mail-gather": { fallback: m.gameMailSortFailed(), prefix: "" },
  "gm:game:play": { fallback: m.gamePlayFailed(), prefix: "" },
  "gm:game:fresh-choices": { fallback: m.gameFreshFailed(), prefix: "" },
  "gm:game:look": { fallback: m.gameLookFailed(), prefix: "" },
  "gm:game:look-art": { fallback: m.gameLookFailed(), prefix: "" },
  "gm:game:add-picture": { fallback: m.gamePictureFailed(), prefix: "" },
  "gm:game:editors": { fallback: m.editorLoadFailed(), prefix: "" },
  "gm:game:editor": { fallback: m.editorLoadFailed(), prefix: "" },
  "gm:game:editor-save": { fallback: m.editorSaveFailed(), prefix: "" },
  "gm:repos:remove": { fallback: "Could not remove this project. Please try again.", prefix: "" },
  "gm:repos:move": { fallback: "Could not move this repository. Please try again.", prefix: "" },
  "gm:repos:configure": PROJECT_CHANGE,
  "gm:repos:apply-file-settings": { fallback: m.projectFilesApplyFailed(), prefix: "" },
  "gm:repos:batch-answer": {
    fallback: "Could not answer this held batch. Please try again.",
    prefix: "Could not answer this held batch: ",
  },
  "gm:repos:setup": { fallback: "Could not add this project. Please try again.", prefix: "" },
  "gm:projects:rename": PROJECT_CHANGE,
  "gm:projects:tags": PROJECT_CHANGE,
  "gm:forges:projects-listed": {
    fallback: "Could not read your repos. Please try again.",
    prefix: "",
  },
  "gm:accounts:custom:review": {
    fallback: "Could not review this server address. Please try again.",
    prefix: "Could not review this server address: ",
  },
  // Fetch from server and Save show the refusal itself, such as a computer out of reach.
  "gm:accounts:custom:address": { fallback: m.accountsCustomApiFetchFailed(), prefix: "" },
  "gm:accounts:custom:connect": {
    fallback: "Could not reach this server. Please try again.",
    prefix: "Could not reach this server: ",
  },
  "gm:accounts:custom:prepare": {
    fallback: "Could not prepare this connection.",
    prefix: "Could not prepare this connection: ",
  },
  "gm:accounts:custom:check": {
    fallback: "Could not check this model.",
    prefix: "Could not check this model: ",
  },
  "gm:accounts:custom:discover": {
    fallback: "Could not read this server's model list. You can enter models manually.",
    prefix: "Could not read this server's model list: ",
  },
  "gm:accounts:custom:save": {
    fallback: "Could not save this connection.",
    prefix: "Could not save this connection: ",
  },
  "gm:accounts:custom:recheck": {
    fallback: "Could not check this connection. Please try again.",
    prefix: "Could not check this connection: ",
  },
  "gm:cards:act": { fallback: "Could not use this choice. Please try again.", prefix: "" },
  "gm:cards:reply": { fallback: "Could not send this reply. Please try again.", prefix: "" },
  // The Helper tab words a failure with no reason itself, in the window's language.
  "gm:task:steer": { fallback: "", prefix: "" },
  // The task browser's address field words a failure with no reason itself.
  "gm:browser:input": { fallback: "", prefix: "" },
  // Check for new models words a failure with no reason itself, under its row.
  "gm:models:check": { fallback: "", prefix: "" },
  "gm:cards:save-file": { fallback: "Could not save this file. Please try again.", prefix: "" },
  "gm:cards:save-files": SAVE_FILES,
  "gm:cards:save-task-files": SAVE_FILES,
  "gm:quota:refresh": {
    fallback: "Could not refresh your plan's allowance. Please try again.",
    prefix: "Could not refresh your plan's allowance: ",
  },
  "gm:models:slots": {
    fallback: "Could not load models. Please try again.",
    prefix: "Could not load models: ",
  },
  "gm:accounts:add": {
    fallback: "Could not add this account. Please try again.",
    prefix: "Could not add this account: ",
  },
  "gm:accounts:sign-in": {
    fallback: SIGN_IN_FALLBACK,
    prefix: "Could not sign in to this account: ",
  },
  // Every refusal of a saved reset is already a whole sentence in the
  // person's language; only an empty one falls back to the sign-in's words.
  "gm:accounts:use-saved-reset": { fallback: SIGN_IN_FALLBACK, prefix: "" },
  "gm:accounts:use-saved-resets": { fallback: SIGN_IN_FALLBACK, prefix: "" },
  "gm:settings:routing:set": {
    fallback: "Could not save routing. Please try again.",
    prefix: "Could not save routing: ",
  },
  "gm:settings:gm-account:set": {
    fallback: "Could not change your GM's account. Please try again.",
    prefix: "Could not change your GM's account: ",
  },
  "gm:devices:invite": { fallback: "Could not make a link. Please try again.", prefix: "" },
  "gm:devices:remove": { fallback: "Could not remove this device. Please try again.", prefix: "" },
  "gm:devices:rename": { fallback: m.settingsSaveFailed(), prefix: "" },
  "gm:devices:set-hours": { fallback: m.settingsSaveFailed(), prefix: "" },
  "gm:devices:add": {
    fallback: `Could not add this ${COMPUTER.one}. Please try again.`,
    prefix: "",
  },
  "gm:devices:try-again": { fallback: "Could not try again. Please try again.", prefix: "" },
  "gm:devices:change-address": {
    fallback: `Could not change where this ${COMPUTER.one} is reached. Please try again.`,
    prefix: "",
  },
  "gm:devices:update": {
    fallback: `Could not update HeyGM on this ${COMPUTER.one}. Please try again.`,
    prefix: "",
  },
  "gm:devices:runs-on": {
    fallback: "Could not change where this project runs. Please try again.",
    prefix: "",
  },
  "gm:devices:added-address:remove": {
    fallback: m.settingsDevicesAddedRemoveFailed(),
    prefix: "",
  },
  "gm:devices:reach-at": { fallback: m.settingsControllingReachFailed(), prefix: "" },
  "gm:devices:address:set": {
    fallback: `Could not change where devices find ${HOME.the}. Please try again.`,
    prefix: "",
  },
  "gm:repos:folder:set": {
    fallback: "Could not change where new projects go. Please try again.",
    prefix: "",
  },
  "gm:settings:gm-model:set": {
    fallback: "Could not change your GM's model. Please try again.",
    prefix: "Could not change your GM's model: ",
  },
  "gm:settings:appearance:set": APPEARANCE_SAVE,
  // Remove in Settings saves the look the same way.
  "gm:settings:own-list:remove": APPEARANCE_SAVE,
  "gm:settings:panels:set": {
    fallback: "Could not change your panels. Please try again.",
    prefix: "Could not change your panels: ",
  },
  "gm:settings:sharing:set": {
    fallback: "Could not change sharing. Please try again.",
    prefix: "Could not change sharing: ",
  },
  "gm:settings:sharing:viewed": {
    fallback: "Could not save your answer. Please try again.",
    prefix: "Could not save your answer: ",
  },
  "gm:settings:sharing:ask": {
    fallback: "Could not save your answer. Please try again.",
    prefix: "Could not save your answer: ",
  },
  "gm:accounts:list": {
    fallback: "Could not read your accounts. Please try again.",
    prefix: "Could not read your accounts: ",
  },
  "gm:accounts:rename": {
    fallback: "Could not rename this account. Please try again.",
    prefix: "Could not rename this account: ",
  },
  "gm:accounts:pin": {
    fallback: "Could not change which account your helpers prefer. Please try again.",
    prefix: "Could not change which account your helpers prefer: ",
  },
  "gm:accounts:keep-going": {
    fallback: "Could not change whether this account keeps going on credits. Please try again.",
    prefix: "Could not change whether this account keeps going on credits: ",
  },
  "gm:accounts:allowance-reader": { fallback: m.settingsSaveFailed(), prefix: "" },
  "gm:accounts:allowance-reader-check": { fallback: m.settingsSaveFailed(), prefix: "" },
  "gm:accounts:budget": { fallback: m.settingsSaveFailed(), prefix: "" },
  "gm:accounts:use-on": { fallback: m.settingsSaveFailed(), prefix: "" },
  "gm:accounts:set-enabled": {
    fallback: "Could not pause or resume this account. Please try again.",
    prefix: "Could not pause or resume this account: ",
  },
  "gm:accounts:remove": {
    fallback: "Could not disconnect this account. Please try again.",
    prefix: "Could not disconnect this account: ",
  },
  "gm:settings:dictation:set": {
    fallback: "Could not save dictation. Please try again.",
    prefix: "Could not save dictation: ",
  },
  "gm:settings:runbooks:set": {
    fallback: "Could not save this runbook. Please try again.",
    prefix: "",
  },
  "gm:settings:runbooks:apply": { fallback: m.projectFilesApplyFailed(), prefix: "" },
  "gm:settings:project-panels:set": { fallback: m.settingsSaveFailed(), prefix: "" },
  "gm:settings:project-panels:apply": { fallback: m.projectFilesApplyFailed(), prefix: "" },
  "gm:settings:runbooks:add": { fallback: m.settingsSaveFailed(), prefix: "" },
  "gm:settings:runbooks:remove": { fallback: m.settingsSaveFailed(), prefix: "" },
  "gm:settings:personal-resources:set": {
    fallback: "Could not save your instructions and skills setting. Please try again.",
    prefix: "",
  },
  "gm:settings:cost-limit:set": {
    fallback: "Could not save the cost limit. Please try again.",
    prefix: "",
  },
  "gm:settings:notifications:set": {
    fallback: "Could not save notifications. Please try again.",
    prefix: "Could not save notifications: ",
  },
  "gm:presence:set": {
    fallback: "Could not save start-at-login and dock settings. Please try again.",
    prefix: "Could not save start-at-login and dock settings: ",
  },
  "gm:models:slots:set": {
    fallback: "Could not save model slots. Please try again.",
    prefix: "Could not save model slots: ",
  },
  "gm:models:slots:reset": {
    fallback: "Could not reset model slots. Please try again.",
    prefix: "Could not reset model slots: ",
  },
  "gm:settings:decisions:set": {
    fallback: "Could not save the decision model. Please try again.",
    prefix: "Could not save the decision model: ",
  },
  "gm:decisions:key:set": {
    fallback: "Could not save the decision model key. Please try again.",
    prefix: "Could not save the decision model key: ",
  },
  "gm:decisions:key:remove": {
    fallback: "Could not remove the decision model key. Please try again.",
    prefix: "Could not remove the decision model key: ",
  },
  "gm:decisions:use:set": {
    fallback: "Could not switch the decision model use. Please try again.",
    prefix: "Could not switch the decision model use: ",
  },
  "gm:retention:purge": {
    fallback: "Purge did not complete. Please try again.",
    prefix: "Purge did not complete: ",
  },
  "gm:retention:delete-outside": {
    fallback: "Could not delete it. Please try again.",
    prefix: "Could not delete it: ",
  },
  "gm:retention:kept-files:set": { fallback: m.settingsSaveFailed(), prefix: "" },
  "gm:retention:kept-files:remove": { fallback: m.settingsSaveFailed(), prefix: "" },
  "gm:app:open-kept-files": { fallback: m.settingsRunbooksOpenFailed(), prefix: "" },
  "gm:keyboard:save": {
    fallback: "Could not save these keys. Please try again.",
    prefix: "Could not save these keys: ",
  },
  // The binding's own words already say why the server could not connect.
  "gm:integrations:add": { fallback: "Could not add this server. Please try again.", prefix: "" },
  "gm:integrations:configure": { fallback: m.settingsSaveFailed(), prefix: "" },
  "gm:integrations:sign-in": INTEGRATION_SIGN_IN,
  "gm:integrations:other-account": INTEGRATION_SIGN_IN,
  "gm:integrations:sign-in-again": INTEGRATION_SIGN_IN,
  "gm:integrations:discord": INTEGRATION_SIGN_IN,
} as const;

type ReadableRequestChannel = keyof typeof REQUEST_COPY;

/**
 * Electron wraps a rejected invoke in its remote method name and the thrown
 * error's class. That syntax belongs to the transport, not the explanation.
 * Keep the reason, without teaching the shell to parse transport messages.
 * Settings failures also name the operation that failed.
 * Unknown/empty failures get a readable fallback rather than an object dump.
 */
export async function readableRequest<T>(
  channel: ReadableRequestChannel,
  invoke: () => Promise<T>,
): Promise<T> {
  try {
    return await invoke();
  } catch (caught) {
    let message = caught instanceof Error ? caught.message.trim() : "";
    const wrapper = `Error invoking remote method '${channel}': `;
    if (message.startsWith(wrapper)) {
      message = message.slice(wrapper.length);
      // Contract failures are diagnostic data, not a refusal explanation.
      if (message.startsWith("ZodError:")) message = "";
      // An Error with no message crosses Electron as just its class name,
      // without a colon. It is still decoration, not a useful reason.
      else message = message.replace(/^(?:Error|[A-Za-z]+Error)(?::(?:\s+|$)|$)/, "").trim();
    }
    if (caught instanceof ZodError) message = "";
    // A different or incomplete transport wrapper is not a refusal reason.
    if (
      !message ||
      message === "[object Object]" ||
      message === "null" ||
      message === "undefined" ||
      message.startsWith("Error invoking remote method") ||
      message.startsWith("No handler registered for '")
    ) {
      throw new Error(REQUEST_COPY[channel].fallback);
    }
    throw new Error(REQUEST_COPY[channel].prefix + message);
  }
}
