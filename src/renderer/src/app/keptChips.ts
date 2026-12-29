import type { AttachedFile } from "@shared/attachments";
import type { PastedText } from "@shared/composer";
import type { ImageAttachment } from "../design";

/**
 * The long pastes, files and pictures waiting in a message box, by the box
 * (docs/composer.md, "Kept across a close"). One message may carry far more
 * than the storage its words wait in holds (./typedWords.ts), so these wait in
 * the window's own database on this computer, until they are sent or removed.
 */
export type Chips = {
  pastes: readonly PastedText[];
  files: readonly AttachedFile[];
  images: readonly ImageAttachment[];
};

export const NO_CHIPS: Chips = { pastes: [], files: [], images: [] };

export const anyChips = ({ pastes, files, images }: Chips): boolean =>
  pastes.length + files.length + images.length > 0;

const NAME = "heygm.keptChips";
const STORE = "chips";

let opened: Promise<IDBDatabase | null> | null = null;

/** The database, or null where the window has none: the chips then live in the box alone. */
function database(): Promise<IDBDatabase | null> {
  opened ??= new Promise((resolve) => {
    try {
      const asked = globalThis.indexedDB.open(NAME, 1);
      asked.onupgradeneeded = () => asked.result.createObjectStore(STORE);
      asked.onsuccess = () => resolve(asked.result);
      asked.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return opened;
}

/** Runs one ask of the store, and answers `otherwise` where it cannot. */
async function ask<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
  otherwise: T,
): Promise<T> {
  const db = await database();
  if (!db) return otherwise;
  return new Promise((resolve) => {
    try {
      const asked = run(db.transaction(STORE, mode).objectStore(STORE));
      asked.onsuccess = () => resolve(asked.result);
      asked.onerror = () => resolve(otherwise);
    } catch {
      resolve(otherwise);
    }
  });
}

export const chipsIn = (box: string): Promise<Chips> =>
  ask<Chips | undefined>("readonly", (store) => store.get(box), undefined).then(
    (kept) => kept ?? NO_CHIPS,
  );

/** The boxes that hold chips. */
export const chipBoxes = (): Promise<string[]> =>
  ask<IDBValidKey[]>("readonly", (store) => store.getAllKeys(), []).then((keys) =>
    keys.filter((key) => typeof key === "string"),
  );

export function keepChips(box: string, chips: Chips): void {
  void ask<unknown>(
    "readwrite",
    (store) => (anyChips(chips) ? store.put(chips, box) : store.delete(box)) as IDBRequest<unknown>,
    undefined,
  );
}
