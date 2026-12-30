import { commands } from "vitest/browser";

/**
 * What every browser test file starts from (docs/testing.md, "The browser
 * layer"): a page holding nothing an earlier file left. Each of the run's
 * browser sessions runs its files one after another in one page of one
 * origin, so the page's local and session storage, its databases, its cookies
 * and its emulated motion setting outlive the file that set them; this clears them,
 * as a launched app's fresh window profile starts empty. It also collects
 * the earlier files' garbage, whose drawings otherwise hold the browser's
 * shared memory until the heap happens to need a collection. The browser
 * project runs it before each file (./freshPageSetup.ts).
 */
export async function freshPage(): Promise<void> {
  await commands.collectGarbage();
  localStorage.clear();
  sessionStorage.clear();
  for (const { name } of await indexedDB.databases()) if (name) await deleted(name);
  await commands.clearCookies();
  // The browser context's own setting, which a fresh page opens with.
  await commands.emulateReducedMotion("no-preference");
}

/** Deletes a database; one a closing page still holds goes as that page lets it go. */
function deleted(name: string): Promise<void> {
  return new Promise((resolve) => {
    const asked = indexedDB.deleteDatabase(name);
    asked.onsuccess = asked.onerror = asked.onblocked = () => resolve();
  });
}
