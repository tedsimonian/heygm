import { DomUtils, parseDocument } from "htmlparser2";
import { describe, expect, it } from "vitest";
import {
  GIT_SETUP_ADDRESS,
  type GitView,
  gitActionOf,
  gitBar,
  gitBody,
  gitSetupBlocks,
} from "./gitSetupPage";

function read(view: GitView) {
  const document = parseDocument(gitBody(view, "<img>"));
  const all = (name: string) => DomUtils.findAll((el) => el.name === name, document.children);
  const text = (name: string) => all(name).map((el) => DomUtils.textContent(el).trim());
  return {
    title: text("h1")[0],
    words: text("p").join(" "),
    buttons: all("button").map((el) => [DomUtils.textContent(el).trim(), el.attribs.value]),
    action: all("form")[0]?.attribs.action,
    bar: all("div").find((el) => el.attribs.role === "progressbar")?.attribs,
  };
}

describe("Git for Windows' setup page", () => {
  it("asks with one install and a way out", () => {
    const page = read({ kind: "ask" });
    expect(page.title).toBe("HeyGM needs Git");
    expect(page.buttons).toEqual([
      ["Install Git", "install"],
      ["Close HeyGM", "close"],
    ]);
    expect(page.action).toBe(GIT_SETUP_ADDRESS);
  });

  it.each([
    ["download", "The download stopped", "Check your internet"],
    ["install", "The install stopped", "Git is not installed"],
    ["unsafe", "The download was not right", "did not open it"],
  ] as const)("says what a failed %s means, and offers another try", (why, title, words) => {
    const page = read({ kind: "failed", why });
    expect(page.title).toBe(title);
    expect(page.words).toContain(words);
    expect(page.buttons).toEqual([
      ["Try again", "install"],
      ["Close HeyGM", "close"],
    ]);
  });

  it("shows a bar and no button while it works, and none once it is ready", () => {
    const running = read({ kind: "running", blocks: 7, step: "downloading" });
    expect(running.bar).toMatchObject({ "aria-valuenow": "7", "aria-valuemax": "20" });
    expect(running.buttons).toEqual([]);
    expect(
      gitBar({ kind: "running", blocks: 7, step: "installing" }).match(/class="on"/g),
    ).toHaveLength(7);
    expect(read({ kind: "ready" })).toMatchObject({ title: "Git is ready", buttons: [] });
  });

  it("fills with the download, then with time, and never looks finished early", () => {
    expect(gitSetupBlocks({ step: "downloading", share: 0 }, 0)).toBe(0);
    expect(gitSetupBlocks({ step: "downloading", share: 0.5 }, 0)).toBe(5);
    expect(gitSetupBlocks({ step: "downloading", share: 1 }, 0)).toBe(9);
    expect(gitSetupBlocks({ step: "installing", share: 1 }, 0)).toBe(10);
    expect(gitSetupBlocks({ step: "installing", share: 1 }, 86_400_000)).toBeLessThan(20);
  });

  it("reads only its own buttons", () => {
    expect(gitActionOf(`${GIT_SETUP_ADDRESS}?do=install`)).toBe("install");
    expect(gitActionOf(`${GIT_SETUP_ADDRESS}?do=close`)).toBe("close");
    expect(gitActionOf(`${GIT_SETUP_ADDRESS}?do=other`)).toBeUndefined();
    expect(gitActionOf("https://example.com/?do=install")).toBeUndefined();
    expect(gitActionOf("not an address")).toBeUndefined();
  });
});
