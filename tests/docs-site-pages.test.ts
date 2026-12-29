import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  type KeyboardModules,
  keyboardPage,
  ownPanelCommands,
} from "../scripts/docs-site-keyboard.ts";
import * as current from "../src/shared/i18n/current";
import * as keyboard from "../src/shared/keyboard";
import * as keymap from "../src/shared/keymap";
import * as presets from "../src/shared/keyPresets";
import * as panelCards from "../src/shared/plugins/panelCards";

/**
 * The docs site's generated pages (docs/docs-site.md, "Generated pages"):
 * the INF-4711 plan's piece 4 asks that Keyboard come from the app's own
 * command list, so it never tells a person something the app does not do.
 */

const ROOT = join(import.meta.dirname, "..");
const modules = { keyboard, keymap, presets, panelCards } as unknown as KeyboardModules;
/** The catalog as its type reads it, a Settings section included where a command has one. */
const catalog: Readonly<Record<string, keyboard.KeyboardCommand>> = keyboard.KEYBOARD_COMMANDS;

/**
 * A command the page leaves out: one in a part of the app some builds do not
 * offer. The captain, on calls: "make it available in every build", so their
 * section no longer keeps them off the page.
 */
function leftOut(id: string): boolean {
  const section = keyboard.isCatalogCommand(id) ? catalog[id]?.section : undefined;
  return section !== undefined && section !== "calls";
}

/** A tab's rows as a person reads them: each command's words and the keys in each column. */
function tabRows(page: string, preset: string): Map<string, { mac: string[]; linux: string[] }> {
  const tab = page.split(`<TabItem label="${preset}">`)[1]?.split("</TabItem>")[0] ?? "";
  const decode = (text: string) =>
    text.replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)));
  const caps = (column: string) =>
    [...column.matchAll(/<kbd>(.*?)<\/kbd>/g)].map((match) => decode(match[1] ?? ""));
  const rows = new Map<string, { mac: string[]; linux: string[] }>();
  for (const line of tab.split("\n")) {
    if (!line.startsWith("| ") || !line.endsWith(" |")) continue;
    const [label, mac, linux] = line.slice(2, -2).split(" | ");
    if (label === undefined || label === "Command" || label === "---") continue;
    rows.set(decode(label), { mac: caps(mac ?? ""), linux: caps(linux ?? "") });
  }
  return rows;
}

describe("the Keyboard page", () => {
  const page = keyboardPage(modules);
  const panels = ownPanelCommands(modules);

  it("shows, for every preset and system, the key the app's own hint shows first", () => {
    for (const preset of presets.PRESET_IDS) {
      const rows = tabRows(page, presets.PRESET_LABELS[preset]);
      for (const [system, column] of [
        ["mac", "mac"],
        ["ctrl", "linux"],
      ] as const) {
        const bindings = keymap.resolveBindings(keymap.presetKeymap(preset), panels, system);
        for (const id of keyboard.allCommandIds(panels)) {
          const entry = keyboard.commandEntry(id, panels, system);
          if (!entry || leftOut(id)) continue;
          const row = rows.get(entry.label);
          expect(row, `${preset}: ${entry.label}`).toBeDefined();
          expect(row?.[column][0], `${preset} on ${system}: ${entry.label}`).toBe(
            keyboard.keyHint(id, bindings, system),
          );
        }
      }
    }
  });

  it("lists the Tasks panel's commands with the key the panel suggests", () => {
    const rows = tabRows(page, presets.PRESET_LABELS.legacy);
    const manifest = JSON.parse(
      readFileSync(join(ROOT, "src/panels/now/manifest.json"), "utf8"),
    ) as {
      commands: { label: string; key?: string }[];
    };
    const find = manifest.commands.find((command) => command.key !== undefined);
    expect(find).toBeDefined();
    expect(rows.get(find?.label ?? "")?.mac).toEqual([find?.key]);
  });

  // INF-5272's plan, piece 1: each shipped language's Keyboard page reads
  // each command exactly as the app shows it in that language.
  it("words each command in the page's language, as the app words it there", () => {
    const arabic = keyboardPage({ ...modules, current } as KeyboardModules, "ar");
    const starts = current.inLanguage(
      "ar",
      () => presets.PRESET_LABELS[presets.NEW_PROFILE_PRESET],
    );
    const rows = tabRows(arabic, starts);
    const labels = current.inLanguage("ar", () =>
      keyboard.allCommandIds(panels).flatMap((id) => {
        const entry = keyboard.commandEntry(id, panels, "mac");
        return entry && !leftOut(id) ? [entry.label] : [];
      }),
    );
    expect(labels).toContain(
      current.inLanguage("ar", () => keyboard.KEYBOARD_COMMANDS["commands.search"].label),
    );
    expect(labels).not.toContain(keyboard.KEYBOARD_COMMANDS["commands.search"].label);
    for (const label of labels) expect(rows.has(label), label).toBe(true);
  });

  it("leaves out a command whose Settings section a build may not offer", () => {
    const hidden = keyboard.COMMAND_IDS.filter(leftOut);
    expect(hidden.length).toBeGreaterThan(0);
    const rows = tabRows(page, presets.PRESET_LABELS[presets.NEW_PROFILE_PRESET]);
    for (const id of hidden) expect(rows.has(keyboard.KEYBOARD_COMMANDS[id].label)).toBe(false);
  });

  it("lists both call commands, which every build offers", () => {
    const rows = tabRows(page, presets.PRESET_LABELS[presets.NEW_PROFILE_PRESET]);
    expect(rows.get(keyboard.KEYBOARD_COMMANDS["call.toggle"].label)).toEqual({
      mac: ["⌥⌘C"],
      linux: ["Ctrl+Alt+C"],
    });
    expect(rows.get(keyboard.KEYBOARD_COMMANDS["call.mute"].label)).toEqual({ mac: [], linux: [] });
  });
});
