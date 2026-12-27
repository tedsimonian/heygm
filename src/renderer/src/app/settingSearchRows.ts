import type { ThisMac } from "@shared/devices";
import { currentLanguage, inLanguage } from "@shared/i18n/current";
import { SOURCE_LANGUAGE } from "@shared/i18n/languages";
import * as m from "@shared/i18n/messages.generated";
import { searchWords } from "@shared/keyboardCommands";
import {
  SETTINGS_INNERS,
  SETTINGS_PAGES,
  type SettingsInnerId,
  settingsSpotName,
  settingsSpotOf,
} from "@shared/settingsLayout";
import { SETTINGS_PLACES, type SettingsPlace } from "@shared/settingsPlaces";
import { isView } from "../devices/viewWords";
import { WHOLE_PROJECT_ITEM } from "../settings/projectGroups";
import { commandMatches } from "./commandRows";

/** A Settings row in command search: its title, and the page it is on. No `item` for an inner page itself. */
export type SettingSearchRow = {
  setting: { section: string; item?: string };
  label: string;
  context: string;
  refusal: null;
};

/** What decides which rows this window draws. */
export type SettingSearchFacts = {
  thisMac: ThisMac | null;
  /** This desktop has a Dock (`thisDesktop().dock`). */
  dock: boolean;
  /** This desktop's window can be the system's translucent material (`thisDesktop().material`). */
  material: boolean;
  /** The installed keys are the tmux preset's. */
  tmux: boolean;
  /** Settings draws Group crew animation (`useCrewGroupingShown`). */
  grouping: boolean;
  /** This computer watches whether you are away (`usePresence().watched`). */
  presence: boolean;
  /** Whether this window shows the section; one it does not lists no row. */
  shows: (section: string) => boolean;
  /** The projects of several repositories, whose pages hold a Whole project tab. */
  severalProjects: readonly { id: string; name: string }[];
};

/** Whether this kind of window draws the row (`SettingsPlace.drawnOn`). */
export function drawsPlace(place: SettingsPlace, facts: SettingSearchFacts): boolean {
  const { thisMac } = facts;
  const home = !isView(thisMac);
  switch (place.drawnOn) {
    case undefined:
      return true;
    case "dock":
      return home && facts.dock;
    case "command":
      return thisMac?.role === "home" && thisMac.byCommand === true && !thisMac.command;
    case "home-settings":
      return home || thisMac?.homeSettings === true;
    case "resets":
      return home || thisMac?.homeResets === true;
    case "material":
      return facts.material;
    case "tmux":
      return facts.tmux;
    case "grouping":
      return facts.grouping;
    case "presence":
      return facts.presence;
    case "state":
      return false;
  }
}

/** The page or inner page a place is on now, as the row's second line names it. */
function pageOf(section: string, item?: string): string {
  const spot = settingsSpotOf(section, item);
  if (!spot) return section;
  const page = SETTINGS_PAGES[spot.page].title();
  return spot.inner && item !== undefined
    ? m.settingsSpotPath({ page, inner: settingsSpotName(spot) })
    : page;
}

/**
 * The words a row is found by beyond its title: its page's name and its
 * own other words, and in another language the English ones too, so a
 * person who knows a setting's English name still finds it, as a command's
 * English name finds the command (docs/keyboard.md, "Command search").
 */
function wordsOf(read: () => string[]): string[] {
  const own = read();
  return currentLanguage() === SOURCE_LANGUAGE
    ? own
    : [...own, ...inLanguage(SOURCE_LANGUAGE, read)];
}

/**
 * The Settings rows command search and Settings' own search list for
 * `query`, in Settings' own order: every row the shared list names
 * (`src/shared/settingsPlaces.ts`) that this window draws, in a section it
 * shows, whose words hold every typed word, first those found by their own
 * words, last those only their page's name finds. Choosing one lands on it as a
 * card's Settings button does. After them come the inner pages, so a
 * subject whose rows depend on what is kept, such as an AI account, is found
 * by its page; last, each project of several repositories lists its Whole
 * project tab, since no other row leads to that project's name and tags.
 */
export function settingSearchRows(query: string, facts: SettingSearchFacts): SettingSearchRow[] {
  const byPage: SettingSearchRow[] = [];
  const byName = SETTINGS_PLACES.flatMap((place) => {
    if (!facts.shows(place.section) || !drawsPlace(place, facts)) return [];
    const label = place.title();
    const context = pageOf(place.section, place.item);
    const own = wordsOf(() => [place.title(), ...searchWords(place.words?.() ?? "")]);
    const row: SettingSearchRow = {
      setting: { section: place.section, item: place.item },
      label,
      context,
      refusal: null,
    };
    if (commandMatches(label, query, own)) return [row];
    // Found only with its page's name: after every row found by its own words.
    const words = [...own, ...wordsOf(() => [pageOf(place.section, place.item)])];
    if (commandMatches(label, query, words)) byPage.push(row);
    return [];
  });
  return [...byName, ...innerPageRows(query, facts), ...wholeProjectRows(query, facts), ...byPage];
}

function innerPageRows(query: string, facts: SettingSearchFacts): SettingSearchRow[] {
  // Before any words the list is Settings' rows; the pages come with a search.
  if (query.trim() === "") return [];
  return (Object.keys(SETTINGS_INNERS) as SettingsInnerId[]).flatMap((id) => {
    const inner = SETTINGS_INNERS[id];
    if (!facts.shows(inner.section)) return [];
    const words = wordsOf(() => [inner.title(), inner.about(), pageOf(id)]);
    if (!commandMatches(inner.title(), query, words)) return [];
    return [{ setting: { section: id }, label: inner.title(), context: pageOf(id), refusal: null }];
  });
}

function wholeProjectRows(query: string, facts: SettingSearchFacts): SettingSearchRow[] {
  if (!facts.shows("projects")) return [];
  const context = pageOf("projects", WHOLE_PROJECT_ITEM);
  const words = wordsOf(() => [
    pageOf("projects", WHOLE_PROJECT_ITEM),
    m.settingsProjectsWholeProject(),
    m.settingsProjectsName(),
    m.settingsProjectsTagsLabel(),
  ]);
  return facts.severalProjects.flatMap((project) => {
    const label = m.settingsProjectsWholeProjectOf({ project: project.name });
    if (!commandMatches(label, query, words)) return [];
    return [
      {
        setting: { section: "projects", item: `${WHOLE_PROJECT_ITEM}${project.id}` },
        label,
        context,
        refusal: null,
      },
    ];
  });
}
