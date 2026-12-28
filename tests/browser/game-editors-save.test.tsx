import type { Json } from "@shared/editors/data";
import type { EditorSave, EditorSaved, EditorView } from "@shared/editors/editor";
import { createRoot } from "react-dom/client";
import { expect, test } from "vitest";
import { useEditor } from "../../src/renderer/src/editors/useEditor";
import { fakeBridge } from "./bridge";
import { held } from "./devicesTab";

/**
 * A save takes a moment after the file is written: the game's history and the
 * helpers come after it. What a helper changes in that moment is the person's
 * to decide on, like any other (docs/game-editors.md, "Saving").
 */

const viewOf = (power: Json): EditorView => ({
  repoId: "r1",
  id: "powers",
  file: {},
  data: { powers: [{ id: "fire", power }] },
  problems: [],
  tries: {},
});

test("a helper's change that lands while a save finishes is asked about, never written over", async () => {
  const sent: EditorSave[] = [];
  const first = held<EditorSaved>();
  const bridge = fakeBridge({
    "inf:game:editor": viewOf(1),
    "inf:game:editor-save": (save: EditorSave) => {
      sent.push(save);
      return sent.length === 1 ? first.promise : { saved: false, view: viewOf(6) };
    },
  });
  Object.defineProperty(window, "heygm", { configurable: true, value: bridge.api });
  let editor!: ReturnType<typeof useEditor>;
  function Probe() {
    editor = useEditor("r1", "powers");
    return null;
  }
  const root = createRoot(document.createElement("div"));
  root.render(<Probe />);
  const at = ["powers", "0", "power"];
  try {
    await expect.poll(() => editor?.data).toEqual({ powers: [{ id: "fire", power: 1 }] });
    editor.edit(at, 88);
    const saving = editor.save();
    editor.edit(at, 99);
    // The helper wrote 6 after the person's 88 went in, before the save answered.
    first.resolve({ saved: true, view: viewOf(6) });
    expect(await saving).toBe(true);
    expect(await editor.save()).toBe(false);
    expect(sent[1]?.edits).toContainEqual({ at, was: 88, now: 99 });
    await expect.poll(() => editor.trouble?.kind).toBe("moved");
    editor.discard();
    await expect.poll(() => editor.data).toEqual({ powers: [{ id: "fire", power: 6 }] });
    expect(editor.unsaved).toBe(0);
  } finally {
    root.unmount();
    localStorage.clear();
  }
});
