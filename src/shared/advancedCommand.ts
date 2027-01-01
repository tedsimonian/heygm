import * as m from "./i18n/messages.generated.ts";
import { type KeyboardCommand, searchWords } from "./keyboardCommandShape.ts";

/** Opens and closes Advanced information beside a card or a job (docs/advanced-information.md). */
export const ADVANCED_COMMAND = {
  get label() {
    return m.cardAdvanced();
  },
  scope: "window",
  runs: "shell",
  repeat: false,
  risk: "navigate",
  keys: [],
  get searchWords() {
    return searchWords(m.commandCardsAdvancedWords());
  },
} as const satisfies KeyboardCommand;
