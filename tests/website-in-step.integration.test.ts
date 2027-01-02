import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { inStep } from "../website/scripts/in-step.mjs";

const PAGES = "website/src/content/docs";
const WORDS = "website/src/content/i18n";
const SCREEN = "src/renderer/src/game/RoadMap.tsx";
let root = "";

const git = (...args: string[]) =>
  execFileSync(
    "git",
    [
      "-c",
      "user.name=Test",
      "-c",
      "user.email=test@example.com",
      "-c",
      "core.autocrlf=false",
      ...args,
    ],
    { cwd: root, encoding: "utf8" },
  );
const write = (file: string, text: string | object) => {
  mkdirSync(dirname(join(root, file)), { recursive: true });
  writeFileSync(join(root, file), typeof text === "string" ? text : JSON.stringify(text));
};
/** Everything that is not empty, so a test names only what it expects. */
const work = () => {
  git("add", "-A");
  return Object.fromEntries(Object.entries(inStep(root)).filter(([, list]) => list.length));
};

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "heygm-in-step-"));
  write(SCREEN, "the board");
  write("src/shared/i18n/messages/en/game.json", { play: "Play it now", save: "Save." });
  write(`${WORDS}/en.json`, { title: "A studio", brand: "HeyGM" });
  write(`${WORDS}/de.json`, { title: "Ein Studio", brand: "HeyGM" });
  write(`${PAGES}/start.mdx`, "Press **Play it now**, not **anything else**.");
  write(`${PAGES}/de/start.mdx`, "Drück **Jetzt spielen**.");
  write("README.md", "HeyGM");
  write("docs/readme/de.md", "HeyGM");
  write("website/src/look/app/roadmap-dark.webp", "1");
  write("website/src/look/app/roadmap-light.webp", "1");
  git("init", "-q");
  git("add", "-A");
  git("commit", "-qm", "start");
  const upTo = git("rev-parse", "--short=9", "HEAD").trim();
  write("website/in-step.json", { upTo, pictures: { roadmap: [SCREEN] } });
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

it("says nothing when nothing changed", () => {
  expect(work()).toEqual({});
});

it("names what is new for people, and leaves repairs out", () => {
  const entry = { id: "a", title: "Name your game", body: "A short name." };
  write("release-notes/changes/name.json", {
    entries: [
      { ...entry, kind: "feature" },
      { ...entry, kind: "fix", title: "A repair" },
    ],
  });
  expect(work()).toEqual({
    news: ["feature: Name your game. A short name. (release-notes/changes/name.json)"],
  });
});

it("names a picture whose screen changed, until it is taken again", () => {
  write(SCREEN, "a new board");
  expect(work()).toEqual({ oldPictures: [`roadmap: ${SCREEN}`] });
  write("website/src/look/app/roadmap-dark.webp", "2");
  expect(work()).toEqual({ oldPictures: [`roadmap: ${SCREEN}`] });
  write("website/src/look/app/roadmap-light.webp", "2");
  expect(work()).toEqual({});
});

it("names a button that the app calls something else now", () => {
  write("src/shared/i18n/messages/en/game.json", { play: "Play", save: "Save." });
  expect(work()).toEqual({ goneNames: [`"Play it now" in ${PAGES}/start.mdx`] });
});

it("names a source that moved away", () => {
  cpSync(join(root, SCREEN), join(root, "src/renderer/src/game/Board.tsx"));
  rmSync(join(root, SCREEN));
  expect(work()).toMatchObject({ goneSources: [`roadmap: ${SCREEN}`] });
});

it("names every language that is behind the English words", () => {
  write(`${WORDS}/en.json`, { title: "Your studio", brand: "HeyGM", more: "More" });
  write(`${PAGES}/start.mdx`, "Press **Play it now** twice.");
  write("README.md", "HeyGM is here");
  expect(work()).toEqual({
    untranslated: [
      "de: title still says the old words",
      "de: more is missing",
      `de: ${PAGES}/de/start.mdx did not change with the English page`,
      "de: docs/readme/de.md did not change with README.md",
    ],
  });
});
