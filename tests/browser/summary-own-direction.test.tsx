import { taskFactsOf } from "@shared/taskFacts";
import type { TaskDetail } from "@shared/tasks";
import type { ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { expect, onTestFinished, test } from "vitest";
import { RestCard } from "../../src/renderer/src/character/studio/StudioSummary";
import { TaskFactRows } from "../../src/renderer/src/design/core/TaskFacts";
import { speak } from "./languageSweep";
import "../../src/renderer/src/design/styles.css";
import "../../src/renderer/src/character/studio/summary.css";

/**
 * "On the desktop in Arabic, a job's pop-up keeps the beginning of an English
 * line that is too long and ends it in an ellipsis, as on Android and the
 * iPhone." The words took the page's right-to-left direction,
 * so the browser cut them at their left, where English begins: a Now line
 * read "…phed the first of the changed views" and the label Photograph read
 * "…otograph". Where English words wrap, the summary's title and the record's
 * Now, each row still begins at the side the app's language reads from, and
 * the last ends in its full stop.
 *
 * Data: a helper's English newest line, longer than the pop-up's three rows,
 * and a title and a record's Now of several rows.
 * Layer: the facts' own rows in one page with the window's stylesheets, at
 * the pop-up's own width and at a record's.
 * Platform prerequisites: none.
 * Shared resources: none beyond the page this file draws in.
 */

const NOW = `${"Photographed the first of the changed views and moving on to the next one. ".repeat(4)}End.`;
const RECORD_NOW = "Photographed the first of the changed views. Now the second.";
const ROUNDING = 1;

function detail(now: string): TaskDetail {
  return {
    id: "t1",
    key: "SCR-1",
    title: "Keep the start of a helper's English words in an Arabic summary.",
    status: "active",
    activity: "running",
    workPosture: { state: "active", reason: "turn" },
    flags: { blocked: false, held: false, needsYou: false, ready: false },
    blockedBy: [],
    cards: [],
    activityLog: [{ id: 1, kind: "progress", text: now, at: Date.now() }],
  } as unknown as TaskDetail;
}

/** Draws `facts` in a host of `className` and `width`, then hands it to `read`. */
function drawn<T>(
  facts: ReactNode,
  className: string,
  width: number,
  read: (host: HTMLElement) => T,
): T {
  const host = document.createElement("div");
  host.className = className;
  host.style.width = `${width}px`;
  document.body.append(host);
  const root = createRoot(host);
  try {
    flushSync(() => root.render(facts));
    return read(host);
  } finally {
    root.unmount();
    host.remove();
  }
}
const popUp = <T,>(now: string, read: (host: HTMLElement) => T): T =>
  drawn(<RestCard row={detail(now)} detail={detail(now)} board={[]} />, "", 400, read);

/** Where each of `el`'s characters but spaces is drawn, in the order the words hold them. */
function characters(el: Element): DOMRect[] {
  const words = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const boxes: DOMRect[] = [];
  const range = document.createRange();
  for (let node = words.nextNode(); node; node = words.nextNode()) {
    const text = node as Text;
    for (let at = 0; at < text.length; at++) {
      if (/\s/.test(text.data[at] ?? "")) continue;
      range.setStart(text, at);
      range.setEnd(text, at + 1);
      boxes.push(range.getBoundingClientRect());
    }
  }
  return boxes;
}

/** What is wrong with a line of English cut after its last row: nothing, when its first letter shows and its last does not. */
function cutFaults(name: string, el: HTMLElement | null): string[] {
  if (!el) return [`${name} is not drawn`];
  const box = el.getBoundingClientRect();
  const letters = characters(el);
  const first = letters[0];
  const last = letters.at(-1);
  if (!first || !last) return [`${name} has no words`];
  const faults: string[] = [];
  if (el.scrollHeight <= el.clientHeight) faults.push(`${name} fits, so nothing is cut`);
  if (first.top < box.top - ROUNDING || first.bottom > box.bottom + ROUNDING)
    faults.push(`${name} cuts its first letter`);
  if (last.top < box.bottom - ROUNDING) faults.push(`${name} shows its last letter, cut elsewhere`);
  return faults;
}

test("in Arabic and English, a long English line on the pop-up keeps its start", () => {
  onTestFinished(() => speak("en"));
  const faults: string[] = [];
  for (const tag of ["ar", "en"]) {
    speak(tag);
    popUp(NOW, (host) => {
      const own = cutFaults("Now", host.querySelector<HTMLElement>('[data-task-fact="now"]'));
      faults.push(...own.map((fault) => `${tag}: ${fault}`));
    });
  }
  expect(faults).toEqual([]);
});

/** What is wrong with English words of several rows on an Arabic page: nothing, when each row begins at the right and the last ends in its full stop. */
function rowFaults(name: string, el: HTMLElement | null): string[] {
  if (!el) return [`${name} is not drawn`];
  const box = el.getBoundingClientRect();
  const lines = new Map<number, DOMRect[]>();
  for (const letter of characters(el)) {
    const line = lines.get(Math.round(letter.top)) ?? [];
    lines.set(Math.round(letter.top), line);
    line.push(letter);
  }
  const rows = [...lines.values()];
  if (rows.length < 2) return [`${name} has ${rows.length} row, not two or more`];
  const faults = rows.flatMap((row, at) => {
    const room = box.right - Math.max(...row.map((letter) => letter.right));
    return Math.abs(room) > ROUNDING
      ? [`${name}'s row ${at + 1} ends ${room.toFixed(1)}px from the right`]
      : [];
  });
  const last = rows.at(-1) as DOMRect[];
  if ((last.at(-1) as DOMRect).right < Math.max(...last.map((letter) => letter.right)))
    faults.push(`${name}'s full stop is not at its end`);
  return faults;
}

test("in Arabic, an English title and Now line of several rows begin at the right and end in their full stop", () => {
  onTestFinished(() => speak("en"));
  speak("ar");
  const faults = [
    ...popUp(RECORD_NOW, (host) => [
      ...rowFaults(
        "the pop-up's title",
        host.querySelector<HTMLElement>('[data-task-fact="task"]'),
      ),
      ...rowFaults("the pop-up's line", host.querySelector<HTMLElement>('[data-task-fact="now"]')),
    ]),
    ...drawn(
      <TaskFactRows facts={taskFactsOf(detail(RECORD_NOW), (model) => model)} />,
      "gm-record-facts",
      280,
      (host) =>
        rowFaults("the record's Now", host.querySelector<HTMLElement>('[data-task-fact="now"]')),
    ),
  ];
  expect(faults).toEqual([]);
});
