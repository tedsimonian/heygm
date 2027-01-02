import type { InvokeResponse } from "@shared/ipc";
import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { inLanguage } from "../../src/shared/i18n/current";
import * as m from "../../src/shared/i18n/messages.generated";
import { fakeBridge } from "./bridge";
import { seededHome, subscribed } from "./freshHome";
import { answerStack, SHOWN_ENTRY } from "./stack";
import { openWindow } from "./window";

// An outside report: with the app in Spanish, a card thread's helper label
// "tripulante" ran over the start of its message, and "oficial" touched its
// own. Each label stays clear of its words, and every row's words start at
// one edge, so the thread still reads as a column.
const LANGUAGE = "es";
const TITLE = "¿Seguimos con la página de ajustes?";
const WORDS = {
  title: TITLE,
  person: "¿Cuánto tarda en cargar?",
  helper: [
    "Medí la carga tres veces y tarda menos de un segundo.",
    "Revisé también el modo oscuro.",
  ],
  gm: "Te aviso cuando termine.",
};

test("a Spanish thread's author labels stay clear of their words", async () => {
  const seeded = subscribed(await seededHome(WORDS));
  const prefs = seeded["gm:shell:preferences"] as InvokeResponse<"gm:shell:preferences">;
  const home = {
    ...seeded,
    "gm:shell:preferences": { ...prefs, appearance: { ...prefs.appearance, language: LANGUAGE } },
  };
  const bridge = fakeBridge(home);
  answerStack(bridge, home);
  bridge.answer("gm:cards:seen-update", { ok: true });
  await page.viewport(1280, 820);
  await openWindow(bridge);
  await expect.element(page.getByRole("region", { name: TITLE, exact: true })).toBeVisible();
  const rows = () => [
    ...document.querySelectorAll<HTMLElement>(`${SHOWN_ENTRY} [data-thread-message]`),
  ];
  await expect.poll(() => rows().length).toBe(4);
  await document.fonts.ready;

  const helper = inLanguage(LANGUAGE, () => m.cardThreadWhoHelper());
  const gm = inLanguage(LANGUAGE, () => m.cardThreadWhoGm());
  const measured = rows().map((row) => {
    const label = row.querySelector<HTMLElement>("[data-thread-who]");
    const words = label?.nextElementSibling;
    if (!label || !words) throw new Error(`row ${row.dataset.threadMessage} has no who and words`);
    // The label's own text, not its box: an overrun draws past the box.
    const ink = document.createRange();
    ink.selectNodeContents(label);
    return {
      who: label.textContent,
      inkRight: ink.getBoundingClientRect().right,
      wordsLeft: words.getBoundingClientRect().left,
    };
  });

  expect(measured.map((row) => row.who)).toEqual([
    inLanguage(LANGUAGE, () => m.cardThreadWhoPerson()),
    gm,
    helper,
    helper,
  ]);
  for (const row of measured) {
    expect(row.inkRight, `"${row.who}" runs into its words`).toBeLessThanOrEqual(row.wordsLeft);
  }
  const edges = new Set(measured.map((row) => Math.round(row.wordsLeft)));
  expect(edges.size, "every row's words start at one edge").toBe(1);
});
