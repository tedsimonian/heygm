import { agreed } from "@shared/agree";
import * as m from "@shared/i18n/messages.generated";
import type { ResetAnswer } from "@shared/reset";
import type { BrowserWindow } from "electron";
import { standaloneDocument } from "../savedDataRefusal";

/**
 * A standalone screen shown when HeyGM cannot open, offering Reset
 * HeyGM (docs/reset.md, "Where a reset can start"): the screen's own
 * words and buttons, then the reset's question in place, which waits for the
 * typed words. Like the hand-over, every button
 * is a form's submit button the window reads from its navigation; the page
 * runs no script of its own.
 */
export type ScreenWords = { title: string; message: string; next: string };

/** What a button on the screen asks. */
export type ScreenAction = "ask" | "keep" | "reset" | "again" | "quit";
const ACTIONS: readonly ScreenAction[] = ["ask", "keep", "reset", "again", "quit"];

/** Where every button's form goes: a name nothing answers, read and stopped by the window. */
export const SCREEN_ADDRESS = "https://reset.invalid/";

export function screenActionOf(url: string): ScreenAction | undefined {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return undefined;
  }
  if (`${parsed.origin}/` !== SCREEN_ADDRESS) return undefined;
  const asked = parsed.searchParams.get("do");
  // A reset nobody can undo waits for the typed words, as the box in Settings does (`AgreeDialog`).
  if (asked === "reset" && !agreed(parsed.searchParams.get("words") ?? "")) return "ask";
  return ACTIONS.find((action) => action === asked);
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

type Row = { action: ScreenAction; label: string; kind: "primary" | "secondary" | "danger" };

function buttons(rows: readonly Row[], focus?: ScreenAction): string {
  return `<form class="actions" method="get" action="${SCREEN_ADDRESS}">${drawn(rows, focus)}</form>`;
}

function drawn(rows: readonly Row[], focus?: ScreenAction): string {
  return rows
    .map(
      (row) =>
        `<button type="submit" name="do" value="${row.action}" class="${row.kind}"${row.action === focus ? " autofocus" : ""}${row.action === "keep" ? " formnovalidate" : ""}>${escapeHtml(row.label)}</button>`,
    )
    .join("");
}

/** What the screen shows now. */
export type ScreenView =
  | { kind: "offer"; words: ScreenWords; again: boolean; note?: string }
  | { kind: "question" }
  | { kind: "resetting" };

export function screenBody(view: ScreenView): string {
  if (view.kind === "question")
    return `<main aria-label="${escapeHtml(m.settingsGeneralReset())}" data-reset-question="">
    <h1>${escapeHtml(m.settingsGeneralResetQuestion())}</h1>
    <p>${escapeHtml(m.settingsGeneralResetDeletes())}</p>
    <p>${escapeHtml(m.resetScreenKeeps())}</p>
    <p class="gone">${escapeHtml(m.uiAgreeNote())}</p>
    <form method="get" action="${SCREEN_ADDRESS}">
      <label for="words">${escapeHtml(m.uiAgreeAsk({ phrase: m.uiAgreePhrase() }))}</label>
      <input id="words" name="words" required autofocus autocomplete="off" spellcheck="false">
      <div class="actions last-first">${drawn([
        // First in the form, so Enter after the words answers with it.
        { action: "reset", label: m.settingsGeneralReset(), kind: "danger" },
        { action: "keep", label: m.settingsGeneralResetKeep(), kind: "secondary" },
      ])}</div></form></main>`;
  if (view.kind === "resetting")
    return `<main aria-label="${escapeHtml(m.settingsGeneralReset())}" aria-busy="true">
    <h1>${escapeHtml(m.settingsGeneralResetting())}</h1></main>`;
  const rows: Row[] = [
    ...(view.again
      ? [{ action: "again" as const, label: m.resetHeldTryAgain(), kind: "primary" as const }]
      : []),
    { action: "ask", label: m.settingsGeneralReset(), kind: "secondary" },
    ...(view.again
      ? [{ action: "quit" as const, label: m.resetHeldQuit(), kind: "secondary" as const }]
      : []),
  ];
  return `<main aria-label="${escapeHtml(view.words.title)}">
    <h1>${escapeHtml(view.words.title)}</h1><p>${escapeHtml(view.words.message)}</p>
    <p>${escapeHtml(view.words.next)}</p>
    ${view.note ? `<p class="note" role="status">${escapeHtml(view.note)}</p>` : ""}
    ${buttons(rows, view.again ? "again" : "ask")}</main>`;
}

const SCREEN_CSS = `
  .status { color: var(--fg-1); margin-bottom: var(--space-3); }
  .note { font-size: var(--text-sm); color: var(--fg-3); margin-top: var(--space-5); }
  .actions { display: flex; flex-wrap: wrap; gap: var(--space-3); margin: 0; }
  button { font-family: var(--font-ui); font-size: var(--text-base); font-weight: var(--weight-medium); line-height: 1; white-space: nowrap; padding: 9px 16px; border-radius: var(--radius-m); border: 1px solid transparent; cursor: pointer; transition: background var(--dur-fast) var(--ease-out), border-color var(--dur-fast) var(--ease-out); }
  button.primary { background: var(--accent); color: #05070d; }
  button.primary:hover { background: var(--accent-hover); }
  button.secondary { background: transparent; color: var(--fg-1); border-color: var(--line-2); }
  button.secondary:hover { background: var(--bg-3); }
  button:focus-visible { outline: none; box-shadow: var(--focus-ring); }
  .actions { margin-top: var(--space-5); }
  .last-first { flex-direction: row-reverse; justify-content: flex-end; }
  .gone { color: var(--danger); }
  label { display: block; margin-top: var(--space-5); }
  input { font: inherit; color: var(--fg-1); background: transparent; width: 100%; box-sizing: border-box; margin-top: var(--space-2); padding: 9px 14px; border: 2px solid var(--line-2); border-radius: var(--radius-m); }
  input:focus { outline: none; box-shadow: var(--focus-ring); }
  button.danger { background: transparent; color: var(--danger); border-color: var(--danger); }
  button.danger:hover { background: var(--danger-dim); }
  .note { margin-top: 0; }
`;

export function screenDocument(view: ScreenView): string {
  return standaloneDocument({ title: "HeyGM", body: screenBody(view), css: SCREEN_CSS });
}

/**
 * Draws the screen in `win` and follows its buttons: Reset HeyGM asks
 * the question, Keep everything goes back, and Reset HeyGM runs
 * `reset`. A reset that was not confirmed goes back to the screen and says
 * nothing changed. `again` and `quit`, on a screen that offers them, are the
 * caller's.
 */
export async function followResetScreen(input: {
  win: BrowserWindow;
  words: ScreenWords;
  /** Whether the screen offers Try again and Quit beside Reset HeyGM. */
  again: boolean;
  reset: () => Promise<ResetAnswer>;
  onAgain?: () => void;
  onQuit?: () => void;
}): Promise<void> {
  const { win } = input;
  const show = (view: ScreenView) =>
    win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(screenDocument(view))}`);
  const offer = (note?: string) =>
    show({ kind: "offer", words: input.words, again: input.again, ...(note ? { note } : {}) });
  let resetting = false;
  win.webContents.on("will-navigate", (event, url) => {
    event.preventDefault();
    const action = screenActionOf(url);
    if (resetting || !action) return;
    if (action === "ask") void show({ kind: "question" });
    else if (action === "keep") void offer();
    else if (action === "again") input.onAgain?.();
    else if (action === "quit") input.onQuit?.();
    else {
      resetting = true;
      void show({ kind: "resetting" })
        .then(() => input.reset())
        .then(
          (answer) => {
            if (answer.outcome === "restarting") return;
            resetting = false;
            void offer(m.resetScreenKept());
          },
          (error: unknown) => {
            console.warn(`[reset] the reset did not start: ${String(error)}`);
            resetting = false;
            void offer(m.resetScreenKept());
          },
        );
    }
  });
  await offer();
}
