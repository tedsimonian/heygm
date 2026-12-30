import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { chromePages, chromeProgram } from "../../../tests/helpers/playtestPages";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { pictureOf } from "./gamePicture";

// Each game runs for six seconds at most (docs/test-cohorts.md budget).
vi.setConfig({ testTimeout: 40_000 });

const chrome = chromeProgram();
const page = (body: string) => {
  const folder = scratchDir("heygm-diary-game-");
  writeFileSync(join(folder, "index.html"), `<!doctype html><body style="margin:0">${body}`);
  return folder;
};
const level = `document.body.innerHTML =
  '<div style="background:rgb(0,90,0);height:100vh"><hr style="margin:0;height:40px;background:#fff"></div>'`;

describe.skipIf(!chrome)("a picture of a game that is being built", () => {
  const taken = (body: string) => pictureOf(chromePages(chrome), page(body));
  const middle = (picture: Awaited<ReturnType<typeof taken>>) =>
    picture && [...picture.rgb.subarray((360 * 1280 + 640) * 3).subarray(0, 3)];

  it("goes past a title screen with a start button in a corner", async () => {
    const picture = await taken(
      `<h1>Title</h1><button style="position:fixed;right:0;bottom:0">Start</button>
       <script>document.querySelector("button").onclick = () => { ${level} }</script>`,
    );
    expect(middle(picture)).toEqual([0, 90, 0]);
  });

  it("goes past a title screen that waits for a key", async () => {
    const picture = await taken(
      `<h1>Press Enter</h1><script>addEventListener("keydown", (e) => { if (e.key === "Enter") { ${level} } })</script>`,
    );
    expect(middle(picture)).toEqual([0, 90, 0]);
  });

  it("takes none of a game that breaks, now or once it is started", async () => {
    const broken = await Promise.all([
      taken("<h1>Title</h1><script>missing()</script>"),
      taken(
        `<h1>Title</h1><script>addEventListener("keydown", () => { ${level}; missing() })</script>`,
      ),
      taken(""),
    ]);
    expect(broken).toEqual([null, null, null]);
  });
});
