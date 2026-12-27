import { SOURCE_LANGUAGE } from "./i18n/languages.ts";

/**
 * Pages of the project's website and docs site that the desktop app or the phone opens. The privacy policy is English
 * only: the site serves no translated copy, so a language's own address would not answer.
 */
export const PRIVACY_POLICY_PAGE = "https://heygm.invalid/privacy/";
/** Where a person gets HeyGM for their computer, which the phone's first screen names. */
export const DOWNLOADS_PAGE = "https://heygm.invalid/downloads/";
/**
 * HeyGM for iPhone and iPad on the App Store: About in the iPhone's Settings opens it, the desktop's phone panel
 * draws it as a code for the phone's camera, and `heygm link --phone` prints it. The address names no country, so
 * Apple sends each visitor to their own country's store.
 */
export const APP_STORE_PAGE = "https://apps.apple.com/app/heygm/id0000000000";
/**
 * HeyGM for Android phones on Google Play, which the desktop's phone panel draws beside the App Store's code and
 * `heygm link --phone` prints. It stays null until the listing is live, since a code for an app Google Play does
 * not list opens its "not found" page; the listing's address is `https://play.google.com/store/apps/details?id=` and
 * the Android app's package name.
 */
export const GOOGLE_PLAY_PAGE: string | null = null;

/**
 * Whether a phone can get HeyGM from a store. No store lists it yet, so nothing sends a person to one: Settings,
 * Devices offers a phone only once one has joined. Set it to true with the listing's real address.
 */
export const PHONE_APPS_LISTED = false as boolean;

/** Whether a page exists: an address under `.invalid` stands for one HeyGM has not published. */
export function isPublished(page: string): boolean {
  return !new URL(page).hostname.endsWith(".invalid");
}

/** Where each phone gets HeyGM, in the order the phone panel and the link command show them. */
export function phoneAppStores(
  googlePlay: string | null = GOOGLE_PLAY_PAGE,
): readonly { store: "app-store" | "google-play"; page: string }[] {
  return [
    { store: "app-store", page: APP_STORE_PAGE },
    ...(googlePlay ? [{ store: "google-play" as const, page: googlePlay }] : []),
  ];
}
/** Where the docs site is published; its own pages and the app's links to them name it. */
export const DOCS_SITE = "https://docs.heygm.invalid";
/**
 * A docs site page and one of its sections in the person's language. English keeps the bare address and every other
 * language lives under its tag in lowercase; a language the site has not shipped yet redirects to the English page.
 * The section is the English heading's id, which every translated page keeps as `{#id}`.
 */
export function docsPage(page: string, section: string, language: string): string {
  const segment = language === SOURCE_LANGUAGE ? "" : `${language.toLowerCase()}/`;
  return `${DOCS_SITE}/${segment}${page}/#${section}`;
}
