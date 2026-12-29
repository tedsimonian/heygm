import { type Connections, connectionsOf, withDrafts } from "@shared/editors/connections";
import { type EditorListing, type EditorView, readEditor } from "@shared/editors/editor";
import { useEffect, useMemo, useState } from "react";
import type { Draft } from "./drafts";
import { knowNames } from "./known";

const LOOK_MS = 10_000;

/**
 * How each game connects (docs/game-editors.md, "How it connects"), by its
 * repository: only the games with a thing that uses another. It counts what
 * the person changed and has not saved. The files are read again when they
 * may have moved on: another page is open, a draft was saved or dropped, the
 * window is back in front, and every few seconds while the picture is open.
 */
export function useConnected(
  editors: readonly EditorListing[] | null,
  drafts: ReadonlyMap<string, Draft>,
  { page, watching }: { page: string | null; watching: boolean },
): ReadonlyMap<string, Connections> {
  const [views, setViews] = useState<readonly EditorView[]>([]);
  const which = JSON.stringify((editors ?? []).map(({ repoId, id }) => [repoId, id]));
  const waiting = JSON.stringify([...drafts.keys()].sort());
  // biome-ignore lint/correctness/useExhaustiveDependencies: a page or a draft that comes or goes is a reason to read again
  useEffect(() => {
    let here = true;
    const read = async () => {
      const found = await Promise.all(
        (JSON.parse(which) as [string, string][]).map(([repoId, id]) =>
          window.heygm.game.editor(repoId, id).catch(() => null),
        ),
      );
      if (here) setViews(found.filter((view) => view !== null));
    };
    void read();
    const again = () => void read();
    window.addEventListener("focus", again);
    const every = watching ? setInterval(again, LOOK_MS) : undefined;
    return () => {
      here = false;
      window.removeEventListener("focus", again);
      clearInterval(every);
    };
  }, [which, waiting, page, watching]);
  return useMemo(() => {
    const games = new Map<string, EditorView[]>();
    for (const view of views) {
      games.set(view.repoId, [...(games.get(view.repoId) ?? []), view]);
      const read = readEditor(view.file);
      if ("editor" in read) knowNames(view.repoId, read.editor, view.data);
    }
    return new Map(
      [...games].flatMap(([repoId, all]) => {
        const found = connectionsOf(
          withDrafts(all, (id) => drafts.get(`${repoId}/${id}`)?.edits ?? []),
        );
        return found.connections.length > 0 || found.look.length > 0 ? [[repoId, found]] : [];
      }),
    );
  }, [views, drafts]);
}
