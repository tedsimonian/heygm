import type { ThisMac } from "@shared/devices";
import { inLanguage, setCurrentLanguage } from "@shared/i18n/current";
import * as m from "@shared/i18n/messages.generated";
import { afterEach, expect, it } from "vitest";
import { type SettingSearchFacts, settingSearchRows } from "./settingSearchRows";

const HOME: ThisMac = { role: "home", left: null };
const VIEW: ThisMac = {
  role: "view",
  name: "MacBook Pro",
  address: "192.168.1.20",
  joinedAt: 0,
  contact: "in-reach",
  readOnly: null,
  heardAt: 0,
  caughtUp: 0,
};

function facts(over: Partial<SettingSearchFacts> = {}): SettingSearchFacts {
  return {
    thisMac: HOME,
    dock: true,
    material: true,
    tmux: true,
    grouping: true,
    presence: true,
    severalProjects: [],
    shows: () => true,
    ...over,
  };
}

/** The rows found; the pages found with them are `pages`. */
const items = (query: string, given: SettingSearchFacts = facts()) =>
  settingSearchRows(query, given).flatMap((row) => row.setting.item ?? []);
const pages = (query: string, given: SettingSearchFacts = facts()) =>
  settingSearchRows(query, given).flatMap((row) =>
    row.setting.item === undefined ? row.setting.section : [],
  );

afterEach(() => setCurrentLanguage("en"));

// #385's plan, part 3: "inbox" finds the Inbox switch, which Settings titles
// HeyGM command, with its page on a second line.
it("finds a row by the extra words its title lacks, naming its page", () => {
  expect(settingSearchRows("inbox", facts())).toEqual([
    {
      setting: { section: "integrations", item: "inbox" },
      label: "HeyGM command",
      context: "Games and tools",
      refusal: null,
    },
  ]);
  // Rows found by their own words come before the rest of a page whose name holds the word.
  expect(items("spending").slice(0, 2)).toEqual(["cost-limit", "paid-job-limit"]);
  for (const words of ["limit", "cost limit", "money limit", "budget", "spending cap"])
    expect(items(words)[0], words).toBe("cost-limit");
  expect(items("voice").slice(0, 2)).toEqual(["dictation", "paid-job-limit"]);
  expect(items("quantum")).toEqual([]);
});

// #385's plan, part 3: found by its row's title and its page's name together.
it("requires every typed word across the title and the page", () => {
  expect(items("look theme")).toEqual(["theme"]);
  expect(items("privacy theme")).toEqual([]);
});

// INF-17677, candidate 17: a project of several repositories keeps its name and tags in its Whole
// project tab, which Find a setting must reach.
it("finds a project's Whole project tab by the project's name, its tags or the tab's words", () => {
  const several = facts({ severalProjects: [{ id: "p-wallet", name: "Wallet" }] });
  expect(settingSearchRows("wallet", several)).toEqual([
    {
      setting: { section: "projects", item: "whole:p-wallet" },
      label: "Wallet, whole project",
      context: "Games and tools, Your games",
      refusal: null,
    },
  ]);
  expect(items("whole project", several)).toEqual(["whole:p-wallet"]);
  expect(items("tags", several)).toContain("whole:p-wallet");
  expect(items("whole project")).toEqual([]);
});

// #385's plan, part 3: a row this computer does not draw is not listed (Show in dock away from a Mac).
it("lists only the rows this kind of window draws", () => {
  expect(items("dock")).toEqual(["show-in-dock"]);
  expect(items("dock", facts({ dock: false }))).toEqual([]);
  expect(items("wash")).toEqual(["window-wash"]);
  expect(items("wash", facts({ material: false }))).toEqual([]);
  expect(items("prefix")).toEqual(["keyboard-prefix"]);
  expect(items("prefix", facts({ tmux: false }))).toEqual([]);
  expect(items("group helper animation")).toEqual(["crew-grouping"]);
  expect(items("group helper animation", facts({ grouping: false }))).toEqual([]);
  expect(items("away")).toEqual(["ambient-away"]);
  expect(items("away", facts({ presence: false }))).toEqual([]);
  // Drawn only while something Settings reads holds, which no window knows before Settings draws.
  for (const query of ["delete inbox notes", "contribution", "local model", "channel", "overlay"])
    expect(items(query)).toEqual([]);
  expect(settingSearchRows("gm ai model", facts())[0]?.setting).toEqual({
    section: "subscriptions",
    item: "firstmate-model",
  });

  const onAView = items("", facts({ thisMac: VIEW }));
  // The dictation switch belongs to this computer even when it controls another (docs/view.md).
  expect(onAView).toContain("dictation");
  for (const item of ["start-at-login", "show-in-dock", "your-panels"])
    expect(onAView).not.toContain(item);
  expect(onAView).toContain("notifications");
  expect(onAView).not.toContain("reset-heygm");
  expect(items("", facts({ thisMac: { ...VIEW, homeResets: true } }))).toContain("reset-heygm");

  expect(items("")).not.toContain("stop-command");
  expect(items("", facts({ thisMac: { ...HOME, byCommand: true } }))).toContain("stop-command");
});

// #385's plan, part 3: offered only where its section shows.
it("lists no row of a section the window does not show", () => {
  const shown = facts({ shows: (id) => id !== "appearance" });
  expect(items("theme", shown)).toEqual([]);
  expect(items("inbox", shown)).toEqual(["inbox"]);
});

// docs/i18n.md: words in every catalog language; an English name still finds the row.
it("finds a row by its words in the window's language and by its English ones", () => {
  setCurrentLanguage("de");
  const title = m.settingsIntegrationsCommandTitle();
  const german = inLanguage("de", () => m.settingsPlaceWordsInbox().split(",")[0]?.trim() ?? "");
  expect(german).not.toBe("inbox");
  for (const query of ["inbox", german]) {
    const [row] = settingSearchRows(query, facts());
    expect(row?.setting.item).toBe("inbox");
    expect(row?.label).toBe(title);
    expect(row?.context).toBe(m.settingsPageTools());
  }
  expect(items("games and tools command")).toContain("inbox");
});

// docs/settings.md: a subject whose rows depend on what is kept is found by its page.
it("finds an inner page by its words, and lists none before a search", () => {
  expect(pages("ai accounts")).toEqual(["accounts"]);
  expect(pages("shared links")).toEqual(["shared"]);
  expect(pages("")).toEqual([]);
  expect(pages("shared links", facts({ shows: () => false }))).toEqual([]);
});
