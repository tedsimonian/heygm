import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { type FakePage, harness } from "../../../tests/helpers/taskBrowserStandIn";
import { takenPictures } from "./takenPictures";

/**
 * A helper's own page file (docs/task-browser.md, "A page from the
 * project"): `open index.html` is served by the browser itself, over the
 * real folder server, so a helper starts no server and meets no port.
 */
function game(name: string): string {
  const folder = scratchDir("heygm-browser-files-");
  mkdirSync(join(folder, "play"));
  writeFileSync(join(folder, "index.html"), `<h1>${name}</h1>`);
  writeFileSync(join(folder, "play", "level 1.html"), "<h1>Level</h1>");
  expect(existsSync(join(folder, "index.html"))).toBe(true);
  return folder;
}
const loaded = (page: FakePage | undefined) => (page?.effects.at(-1) ?? "").replace("load ", "");
const read = async (url: string) => (await fetch(url)).text();

describe("a helper opens a page of its own files", () => {
  it("serves two helpers' folders at once at addresses of their own, and ends each with its browser", async () => {
    const { browsers, pages } = harness();
    const first = await browsers.forTask("t1").navigate({ url: "index.html", folder: game("One") });
    const second = await browsers
      .forTask("t2")
      .navigate({ url: "./index.html?level=2#start", folder: game("Two") });
    expect([first.refused, second.refused]).toEqual([undefined, undefined]);
    const [one, two] = [loaded(pages[0]), loaded(pages[1])];
    expect(new URL(one).port).not.toBe(new URL(two).port);
    expect(two).toMatch(/\/index\.html\?level=2#start$/);
    expect(await read(one)).toContain("One");
    expect(await read(two)).toContain("Two");
    expect(browsers.fact("t1")).not.toMatchObject({ own: true });
    expect(
      pages[0]?.opened.allow({ url: one.replace("index.html", "game.js"), topLevel: false }),
    ).toBe(true);

    await browsers.forTask("t1").close();
    await expect(read(one)).rejects.toThrow();
    expect(await read(two)).toContain("Two");
    browsers.closeTask("t2");
    await expect(read(two)).rejects.toThrow();
  });

  it("keeps one server for a folder, and ends it when the helper opens another folder", async () => {
    const { browsers, pages } = harness();
    const folder = game("After");
    const helper = browsers.forTask("t1");
    await helper.navigate({ url: "index.html", folder });
    const after = loaded(pages[0]);
    await helper.navigate({ url: "play\\level 1.html", folder });
    expect(loaded(pages[0])).toBe(after.replace("index.html", "play/level%201.html"));
    await helper.navigate({ url: "index.html", folder: game("Before") });
    expect(await read(loaded(pages[0]))).toContain("Before");
    await expect(read(after)).rejects.toThrow();
    browsers.closeTask("t1");
  });

  it("names one script after sixty presses by hand on a page of files, until the next turn", async () => {
    const places = { pages: {} as never, evidenceDir: "", workingCopy: "", tempDir: "" };
    const { browsers } = harness({ compare: () => places });
    const helper = browsers.forTask("t1");
    const press = () => helper.act({ action: "press", key: "Enter" } as never);
    await helper.navigate({ url: "https://example.com/" });
    for (let n = 0; n < 61; n += 1) await press();
    expect((await press()).text).not.toContain("play index.html --script");
    await helper.navigate({ url: "index.html", folder: game("One") });
    for (let n = 0; n < 60; n += 1) await press();
    const late = await press();
    expect(late.refused).toBeTruthy();
    expect(late.text).toContain("play index.html --script");
    browsers.turn("t1", true);
    expect((await press()).text).not.toContain("play index.html --script");
    browsers.closeTask("t1");
  });

  it("counts no picture of an address another task's browser had open first, whatever its name", async () => {
    const { browsers, evidence } = harness();
    const taken = async () => (await takenPictures(join(evidence, "t2"))).size;
    await browsers.forTask("t1").navigate({ url: "http://localhost:8765/" });
    const helper = browsers.forTask("t2");
    const same = await helper.navigate({ url: "http://127.0.0.1:8765/index.html" });
    expect(same.refused).toBeUndefined();
    expect(same.text).toContain("Another task's browser had port 8765");
    expect((await helper.capture({})).image).toBeDefined();
    expect(await taken()).toBe(0);
    // The two ways the answer names are the task's own, and the first task keeps its page.
    const own = await helper.navigate({ url: "index.html", folder: game("Two") });
    expect(own.text).not.toContain("Another task's browser");
    await helper.capture({});
    expect(await taken()).toBe(1);
    const again = await browsers.forTask("t1").navigate({ url: "http://localhost:8766/" });
    expect(again.text).not.toContain("Another task's browser");
    browsers.closeTask("t1");
    browsers.closeTask("t2");
  });

  it("refuses a file the folder does not hold, and reads a website's name as an address", async () => {
    const { browsers, pages } = harness();
    const folder = game("One");
    const helper = browsers.forTask("t1");
    const missing = await helper.navigate({ url: "gone.html", folder });
    expect(missing).toMatchObject({ refused: "refused" });
    expect(missing.text).toContain("There is no gone.html in this folder yet.");
    expect(pages).toHaveLength(0);
    // With no folder told, a file is no address.
    expect(await helper.navigate({ url: "index.html" })).toMatchObject({ refused: "refused" });
    const site = await helper.navigate({ url: "example.com/index.html", folder });
    expect(site.text).not.toContain("in this folder");
  });
});
