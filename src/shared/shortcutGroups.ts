import * as m from "./i18n/messages.generated";
import { type AnyCommandId, isCatalogCommand } from "./keyboard";

/**
 * The parts Settings' list of shortcuts stands in (docs/keyboard.md,
 * "Changing keys"), in the order it shows them: what a person wants to do,
 * never which code runs it.
 */
export const SHORTCUT_GROUPS = ["write", "cards", "open", "move", "look"] as const;
export type ShortcutGroup = (typeof SHORTCUT_GROUPS)[number];

export const SHORTCUT_GROUP_NAMES: Readonly<Record<ShortcutGroup, () => string>> = {
  write: m.settingsKeyboardGroupWrite,
  cards: m.settingsKeyboardGroupCards,
  open: m.settingsKeyboardGroupOpen,
  move: m.settingsKeyboardGroupMove,
  look: m.settingsKeyboardGroupLook,
};

/** The commands whose group their id's first word does not say. */
const ONES: Partial<Record<AnyCommandId, ShortcutGroup>> = {
  "focus.main-message": "write",
  "focus.card-reply": "write",
  "firstmate.reply": "write",
  cancel: "move",
};

const BY_FIRST_WORD: Readonly<Record<string, ShortcutGroup>> = {
  message: "write",
  call: "write",
  cards: "cards",
  focus: "cards",
  viewer: "cards",
  browser: "cards",
  task: "cards",
  regions: "move",
  move: "move",
  views: "move",
  crew: "move",
  computers: "move",
  size: "look",
  ambient: "look",
  private: "look",
  "crew-grouping": "look",
};

/** A command's part of the list; one that opens something, a panel's too, is under Find and open. */
export function shortcutGroupOf(id: AnyCommandId): ShortcutGroup {
  if (!isCatalogCommand(id)) return "open";
  return ONES[id] ?? BY_FIRST_WORD[id.split(".")[0] ?? ""] ?? "open";
}
