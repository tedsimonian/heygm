import { z } from "zod";
import type { KeySystem } from "./platform";

export const dictationKeySchema = z.enum(["AltRight", "MetaRight", "ControlRight", "ShiftRight"]);
export type DictationKey = z.infer<typeof dictationKeySchema>;
export const dictationSettingsSchema = z.object({ enabled: z.boolean(), key: dictationKeySchema });
export type DictationSettings = z.infer<typeof dictationSettingsSchema>;
export const DEFAULT_DICTATION: DictationSettings = { enabled: true, key: "AltRight" };

export function dictationKeyCap(key: DictationKey, words: KeySystem = "mac"): string {
  return words === "mac"
    ? { AltRight: "⌥", MetaRight: "⌘", ControlRight: "⌃", ShiftRight: "⇧" }[key]
    : { AltRight: "Alt", MetaRight: "Super", ControlRight: "Ctrl", ShiftRight: "Shift" }[key];
}

/**
 * Whether the key also holds shortcuts: right ⌘ and right ⌃ (right Super and
 * right Ctrl on Linux) do, and right Shift holds capitals, so a press of one records only once it is clearly
 * not one (docs/composer.md, "Voice"). Right ⌥ types characters instead, and
 * records the moment it goes down.
 */
export function dictationKeyHoldsShortcuts(key: DictationKey): boolean {
  return key !== "AltRight";
}
