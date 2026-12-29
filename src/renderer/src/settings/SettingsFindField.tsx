import * as m from "@shared/i18n/messages.generated";
import { Input } from "../design";

/**
 * The search field over Settings' page list (docs/keyboard.md, "Lists and
 * Settings"): words typed here show the settings they find in place of the
 * page (`SettingsFound.tsx`). Enter and ↓ go to the first one found, and
 * Escape empties the field, which shows the page again.
 */
export function SettingsFindField({
  query,
  onQuery,
  results,
}: {
  query: string;
  onQuery: (query: string) => void;
  /** The id of the panel that shows what was found. */
  results: string;
}) {
  const label = m.commandSettingsFind();
  return (
    <Input
      type="search"
      aria-label={label}
      aria-controls={results}
      placeholder={label}
      autoComplete="off"
      spellCheck={false}
      data-settings-find=""
      value={query}
      onChange={(event) => onQuery(event.currentTarget.value)}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing || query.trim() === "") return;
        if (event.key === "Escape") {
          // Only an empty field's Escape goes on to leave Settings.
          event.preventDefault();
          event.stopPropagation();
          onQuery("");
          return;
        }
        if (event.key !== "Enter" && event.key !== "ArrowDown") return;
        event.preventDefault();
        document
          .getElementById(results)
          ?.querySelector<HTMLElement>("[data-settings-found] button")
          ?.focus();
      }}
    />
  );
}
