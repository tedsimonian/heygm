import * as m from "./i18n/messages.generated.ts";
import type { SETTINGS_SECTION_NAMES } from "./showActions";

/**
 * Where everything in Settings stands (docs/settings.md): eight pages, each
 * with the few options most people change, the rest behind More options, and
 * inner pages behind an Open button.
 *
 * A card, the GM, a panel or a command names a place by its section
 * and row (`settingsPlaces.ts`). Those names are kept forever, since saved
 * cards and other people's panels hold them, so `settingsSpotOf` turns each
 * into the page that shows it now.
 */
export type SettingsSectionId = keyof typeof SETTINGS_SECTION_NAMES;

export const SETTINGS_PAGE_IDS = [
  "basics",
  "look",
  "keyboard-voice",
  "ai",
  "helpers",
  "tools",
  "devices",
  "privacy",
] as const;
export type SettingsPageId = (typeof SETTINGS_PAGE_IDS)[number];

type Words = { title: () => string; about: () => string };

export const SETTINGS_PAGES: Readonly<Record<SettingsPageId, Words>> = {
  basics: { title: m.settingsPageBasics, about: m.settingsPageBasicsAbout },
  look: { title: m.settingsPageLook, about: m.settingsPageLookAbout },
  "keyboard-voice": { title: m.settingsPageKeyboard, about: m.settingsPageKeyboardAbout },
  ai: { title: m.settingsPageAi, about: m.settingsPageAiAbout },
  helpers: { title: m.settingsPageHelpers, about: m.settingsPageHelpersAbout },
  tools: { title: m.settingsPageTools, about: m.settingsPageToolsAbout },
  devices: { title: m.settingsPageDevices, about: m.settingsPageDevicesAbout },
  privacy: { title: m.settingsPagePrivacy, about: m.settingsPagePrivacyAbout },
};

/** An inner page: the page its Open button is on, and the section whose gates it follows. */
export type SettingsInner = Words & {
  page: SettingsPageId;
  section: SettingsSectionId;
  /** Its Open button waits behind the page's More options. */
  more?: true;
};

const inner = (
  page: SettingsPageId,
  section: SettingsSectionId,
  title: () => string,
  about: () => string,
  more?: true,
): SettingsInner => ({ page, section, title, about, ...(more ? { more } : {}) });

export const SETTINGS_INNERS = {
  version: inner("basics", "general", m.settingsInnerVersion, m.settingsInnerVersionAbout),
  themes: inner("look", "appearance", m.settingsInnerThemes, m.settingsInnerThemesAbout),
  "keep-open": inner("look", "panels", m.settingsInnerKeepOpen, m.settingsInnerKeepOpenAbout),
  music: inner("look", "appearance", m.settingsInnerMusic, m.settingsInnerMusicAbout, true),
  keys: inner("keyboard-voice", "keyboard", m.settingsInnerKeys, m.settingsInnerKeysAbout),
  accounts: inner("ai", "subscriptions", m.settingsInnerAccounts, m.settingsInnerAccountsAbout),
  used: inner("ai", "usage", m.settingsInnerUsed, m.settingsInnerUsedAbout),
  models: inner("ai", "subscriptions", m.settingsInnerModels, m.settingsInnerModelsAbout, true),
  paid: inner("ai", "subscriptions", m.settingsInnerPaid, m.settingsInnerPaidAbout, true),
  voice: inner("ai", "subscriptions", m.settingsInnerVoice, m.settingsInnerVoiceAbout, true),
  search: inner("ai", "subscriptions", m.settingsInnerSearch, m.settingsInnerSearchAbout, true),
  report: inner("ai", "subscriptions", m.settingsInnerReport, m.settingsInnerReportAbout, true),
  guides: inner("helpers", "runbooks", m.settingsInnerGuides, m.settingsInnerGuidesAbout),
  jobs: inner("helpers", "automation", m.settingsInnerJobs, m.settingsInnerJobsAbout),
  observe: inner("helpers", "observe", m.settingsInnerObserve, m.settingsInnerObserveAbout, true),
  games: inner("tools", "projects", m.settingsInnerGames, m.settingsInnerGamesAbout),
  engines: inner("tools", "general", m.settingsInnerEngines, m.settingsInnerEnginesAbout),
  art: inner("tools", "integrations", m.settingsInnerArt, m.settingsInnerArtAbout),
  links: inner("tools", "integrations", m.settingsInnerLinks, m.settingsInnerLinksAbout),
  sites: inner("tools", "integrations", m.settingsInnerSites, m.settingsInnerSitesAbout, true),
  shared: inner("privacy", "general", m.settingsInnerShared, m.settingsInnerSharedAbout),
  "keys-kept": inner("privacy", "secrets", m.settingsInnerSecrets, m.settingsInnerSecretsAbout),
  sent: inner("privacy", "general", m.settingsInnerSent, m.settingsInnerSentAbout, true),
} as const satisfies Record<string, SettingsInner>;
export type SettingsInnerId = keyof typeof SETTINGS_INNERS;

/** Where one place stands: its page, the inner page that holds it, and whether More options does. */
export type SettingsSpot = {
  page: SettingsPageId;
  inner?: SettingsInnerId;
  more?: true;
};

/** Where a section opens when nothing in it is named. */
const SECTION_SPOTS: Readonly<Record<SettingsSectionId, SettingsSpot>> = {
  general: { page: "basics" },
  appearance: { page: "look" },
  panels: { page: "look", inner: "keep-open", more: true },
  keyboard: { page: "keyboard-voice", inner: "keys" },
  projects: { page: "tools", inner: "games" },
  subscriptions: { page: "ai", inner: "accounts" },
  runbooks: { page: "helpers", inner: "guides" },
  usage: { page: "ai", inner: "used" },
  automation: { page: "helpers", inner: "jobs" },
  integrations: { page: "tools", inner: "links" },
  secrets: { page: "privacy", inner: "keys-kept" },
  devices: { page: "devices" },
  // Its links stand under the page list, on every page.
  community: { page: "basics" },
  observe: { page: "helpers", inner: "observe" },
};

/** The rows that stand somewhere else than their section opens. */
const ITEM_SPOTS: Readonly<Record<string, SettingsSpot>> = {
  "general/version": { page: "basics", inner: "version" },
  "general/update-channel": { page: "basics", inner: "version" },
  "general/private-details": { page: "privacy" },
  "general/diagnostics": { page: "privacy" },
  "general/contribution": { page: "privacy" },
  "general/purge-task-data": { page: "privacy", more: true },
  "general/reset-heygm": { page: "privacy", more: true },
  "general/playtest": { page: "tools", inner: "engines" },
  "general/game-judge": { page: "helpers" },
  "general/keep-building": { page: "helpers" },
  "general/game-pictures": { page: "helpers" },
  "general/hooks": { page: "helpers", more: true },
  "general/kept-working-files": { page: "helpers" },
  "general/claude-policy-studio": { page: "helpers", more: true },
  "general/claude-policy-gm": { page: "helpers", more: true },
  "general/dictation": { page: "keyboard-voice" },
  "panels/keep-work": { page: "look", inner: "keep-open" },
  "panels/keep-activity": { page: "look", inner: "keep-open" },
  "panels/news-as-cards": { page: "look", inner: "keep-open" },
  "general/your-panels": { page: "look", inner: "keep-open" },
  "general/local-seat": { page: "ai", inner: "accounts" },
  "general/local-seat-url": { page: "ai", inner: "accounts" },
  "general/local-seat-model": { page: "ai", inner: "accounts" },
  "appearance/language": { page: "basics" },
  "appearance/look": { page: "basics" },
  "appearance/size": { page: "basics" },
  "appearance/theme": { page: "look", inner: "themes" },
  "appearance/keep-cards-maximized": { page: "look", more: true },
  "appearance/side-by-side-views": { page: "look", more: true },
  "appearance/keep-studio-open": { page: "look", more: true },
  "appearance/studio-labels": { page: "look", more: true },
  "appearance/studio-grouping": { page: "look", more: true },
  "appearance/font-app": { page: "look", more: true },
  "appearance/font-reading": { page: "look", more: true },
  "appearance/font-code": { page: "look", more: true },
  "appearance/ambient-style": { page: "look", inner: "music" },
  "appearance/ambient-own": { page: "look", inner: "music" },
  "appearance/ambient-volume": { page: "look", inner: "music" },
  "appearance/ambient-away": { page: "look", inner: "music" },
  "keyboard/keyboard-preset": { page: "keyboard-voice" },
  "keyboard/keyboard-prefix": { page: "keyboard-voice" },
  "keyboard/keyboard-reminders": { page: "keyboard-voice", more: true },
  "keyboard/keyboard-typing-mark": { page: "keyboard-voice", more: true },
  "keyboard/keyboard-card-overlay": { page: "keyboard-voice", more: true },
  "keyboard/keyboard-call-mute": { page: "keyboard-voice", more: true },
  "subscriptions/gm-model": { page: "ai" },
  "subscriptions/cost-limit": { page: "ai" },
  "subscriptions/personal-resources": { page: "helpers", more: true },
  "subscriptions/paid-job-limit": { page: "ai", inner: "paid" },
  "subscriptions/paid-job-models": { page: "ai", inner: "paid" },
  "subscriptions/usage-connection": { page: "ai", inner: "report" },
  "subscriptions/story-writer": { page: "ai", more: true },
  "subscriptions/summary-point": { page: "ai", more: true },
  "subscriptions/live-voice": { page: "ai", inner: "voice" },
  "subscriptions/decisions": { page: "ai", inner: "models" },
  "integrations/inbox": { page: "tools", more: true },
  "integrations/delete-inbox-notes": { page: "privacy", more: true },
};

function own<T>(record: Readonly<Record<string, T>>, key: string): T | undefined {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

/**
 * The spot a place is at now. `section` is a section's id, or a page's or an
 * inner page's own; `item` a row of the section, or anything else the section
 * opens, such as a project's id. Undefined for a section this app does not
 * place, such as one a plugin adds.
 */
export function settingsSpotOf(section: string, item?: string | null): SettingsSpot | undefined {
  const at = item ? own(ITEM_SPOTS, `${section}/${item}`) : undefined;
  if (at) return at;
  const bySection = own(SECTION_SPOTS as Readonly<Record<string, SettingsSpot>>, section);
  if (bySection) return bySection;
  const page = own(SETTINGS_INNERS as Readonly<Record<string, SettingsInner>>, section)?.page;
  if (page) return { page, inner: section as SettingsInnerId };
  return own(SETTINGS_PAGES as Readonly<Record<string, Words>>, section)
    ? { page: section as SettingsPageId }
    : undefined;
}

/** What a spot is called where a button or the search names it: its inner page, or its page. */
export function settingsSpotName(spot: SettingsSpot): string {
  return spot.inner ? SETTINGS_INNERS[spot.inner].title() : SETTINGS_PAGES[spot.page].title();
}
