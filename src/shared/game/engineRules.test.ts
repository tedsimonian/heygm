import { describe, expect, it } from "vitest";
import { ENGINE_IDS, type EngineId, engineNameOf } from "../engines";
import type { PathAnswers } from "./answers";
import { ENGINE_FACTS } from "./engineFacts";
import {
  engineNamed,
  engineNotes,
  engineStrengths,
  startsSmall,
  suggestEngines,
} from "./engineRules";

const PC = ["windows", "linux"] as const;
const beginner = { design: "never", code: "never", art: "never", release: "never" } as const;
const top = (answers: PathAnswers, past: EngineId[] = []) => suggestEngines({ answers, past }).top;

describe("suggestEngines", () => {
  // The expected engines were written down before the rules first ran (docs/game-path.md, "The engine step").
  const IDEAS: [string, PathAnswers, EngineId[]][] = [
    [
      "a 2D roguelike for a computer",
      { genre: "roguelike_survival2d", look: "2d", platforms: [...PC], features: ["physics"] },
      ["godot"],
    ],
    [
      "a 2D survival game in a browser",
      {
        genre: "roguelike_survival2d",
        look: "2d",
        platforms: ["web"],
        features: ["many_units"],
      },
      ["godot", "phaser", "defold"],
    ],
    [
      "realistic 3D action",
      {
        genre: "action3d",
        look: "realistic3d",
        platforms: ["windows"],
        features: ["top_graphics", "physics"],
      },
      ["unreal", "unity"],
    ],
    [
      "a detailed 3D strategy game with big armies",
      {
        genre: "strategy3d",
        look: "realistic3d",
        platforms: ["windows"],
        features: ["many_units", "top_graphics", "big_world"],
      },
      ["unreal", "unity"],
    ],
    [
      "a cozy visual novel",
      {
        genre: "story",
        look: "2d",
        platforms: ["windows", "web"],
        features: ["story_choices"],
        levels: beginner,
      },
      ["renpy"],
    ],
    [
      "a 3D game with friends on computers and phones",
      {
        genre: "small3d",
        look: "3d",
        platforms: ["windows", "android"],
        features: ["multiplayer", "physics"],
      },
      ["unity"],
    ],
    [
      "realistic 3D in a browser",
      { genre: "action3d", look: "realistic3d", platforms: ["web"] },
      ["unity"],
    ],
    ["nothing answered yet", {}, ["godot", "unity"]],
  ];
  it.each(IDEAS)("suits %s", (_idea, answers, expected) => {
    expect(expected).toContain(top(answers));
  });

  it("offers an engine built for the browser when the game is only for the browser", () => {
    const { top: first, second } = suggestEngines({
      answers: { genre: "small3d", look: "3d", platforms: ["web"], features: ["physics"] },
    });
    expect([first, second].some((id) => id && ENGINE_FACTS[id].webNative)).toBe(true);
  });

  it("reads a theme such as racing as the kind it is built most like", () => {
    const pick = (answers: PathAnswers) => suggestEngines({ answers });
    const pc: PathAnswers = { platforms: ["windows", "linux"] };
    expect(pick({ ...pc, genre: "racing", look: "3d" })).toEqual(
      pick({ ...pc, genre: "small3d", look: "3d" }),
    );
    expect(pick({ ...pc, genre: "farming", look: "2d" })).toEqual(
      pick({ ...pc, genre: "rpg2d", look: "2d" }),
    );
    // Without a look it says no more than "not sure".
    expect(pick({ ...pc, genre: "horror" })).toEqual(pick({ ...pc, genre: "not_sure" }));
    expect(engineStrengths("godot", { genre: "racing", look: "3d" }).genre).toBeNull();
    expect(engineStrengths("godot", { genre: "small3d", look: "3d" }).genre).toBe("small3d");
  });

  it("says a tiny browser story may need no engine, and still suggests some", () => {
    const answers: PathAnswers = { genre: "story", platforms: ["web"], size: "tiny" };
    const suggestion = suggestEngines({ answers });
    expect(suggestion.noEngine).toBe("story");
    expect(suggestion.top).not.toBeNull();
    // So is a tiny flat game of any kind, until it needs what an engine brings.
    const flat: PathAnswers = { ...answers, genre: "action2d", look: "2d" };
    expect(suggestEngines({ answers: flat }).noEngine).toBe("flat");
    const falls: PathAnswers = { ...flat, features: ["physics"] };
    expect(suggestEngines({ answers: falls }).noEngine).toBeNull();
    expect(suggestEngines({ answers: { ...answers, size: "large" } }).noEngine).toBeNull();
  });

  it("lets a past engine settle a near tie but never beat a better one", () => {
    const roguelike: PathAnswers = {
      genre: "roguelike_survival2d",
      look: "2d",
      platforms: [...PC],
      features: ["physics"],
    };
    expect(top(roguelike, ["unreal"])).toBe(top(roguelike));
    const jumping: PathAnswers = {
      genre: "action2d",
      look: "2d",
      platforms: [...PC],
      features: ["physics"],
    };
    const { also, second } = suggestEngines({ answers: jumping });
    const near = [...also, second].filter((id) => id !== null);
    expect(near.some((id) => top(jumping, [id]) === id)).toBe(true);
  });

  it("never suggests an engine that cannot make a version the game needs", () => {
    for (const platform of ["web", "windows", "linux", "android", "console"] as const)
      for (const genre of ["action2d", "rpg2d", "story", "action3d"] as const) {
        const answers: PathAnswers = { genre, platforms: [platform] };
        const { top: first, second, also } = suggestEngines({ answers });
        for (const id of [first, second, ...also])
          if (id)
            expect(engineNotes(id, { answers }).map((n) => n.kind)).not.toContain("no-target");
      }
  });
});

describe("what a person hears before they pick", () => {
  it("is told when an editor does not run on this computer, and the suggestion stays", () => {
    const answers: PathAnswers = { genre: "rpg2d", look: "2d", platforms: ["windows"] };
    const kinds = (id: EngineId, system?: "windows" | "linux" | null) =>
      engineNotes(id, { answers, system }).map((note) => note.kind);
    expect(kinds("rpgmaker", "linux")).toContain("no-editor");
    for (const system of ["windows", null, undefined] as const)
      expect(kinds("rpgmaker", system)).not.toContain("no-editor");
    expect(kinds("godot", "linux")).not.toContain("no-editor");
    expect(suggestEngines({ answers, system: "linux" })).toEqual(suggestEngines({ answers }));
  });

  it("is told to start small only when new to code and after realistic 3D", () => {
    expect(startsSmall({ look: "realistic3d", levels: beginner })).toBe(true);
    expect(startsSmall({ look: "3d", levels: beginner })).toBe(false);
    expect(startsSmall({ look: "realistic3d" })).toBe(false);
    expect(
      startsSmall({ look: "realistic3d", levels: { ...beginner, code: "professional" } }),
    ).toBe(false);
  });
});

describe("a console game", () => {
  it("gets an engine whose makers support consoles before one that needs outside help", () => {
    const answers: PathAnswers = {
      genre: "action2d",
      look: "2d",
      platforms: ["windows", "console"],
    };
    const { top: first, second } = suggestEngines({ answers });
    for (const id of [first, second]) expect(id && ENGINE_FACTS[id].targets.console).toBe(2);
  });

  it("is told when an engine needs outside help for it, and when it cannot be made", () => {
    const kinds = (id: "godot" | "renpy" | "unity" | "twine") =>
      engineNotes(id, { answers: { platforms: ["console"] } }).map((note) => note.kind);
    expect(kinds("godot")).toEqual(["console-help"]);
    expect(kinds("renpy")).toEqual(["console-help"]);
    expect(kinds("unity")).not.toContain("console-help");
    expect(kinds("twine")).toContain("no-target");
  });
});

describe("engineNamed", () => {
  it.each([
    ["godot", "godot"],
    ["LOVE2D", "love"],
    ["Unreal Engine 5", "unreal"],
    ["Unreal", "unreal"],
    [" renpy ", "renpy"],
    ["Babylon.js", "babylonjs"],
  ])("knows %s", (typed, id) => {
    expect(engineNamed(typed)).toEqual({ kind: "listed", id });
  });
  it.each([
    "O3DE",
    "My studio's own engine",
    "Unity-like thing",
    "RPG Maker XP",
    "Ünknown 引擎",
    "constructor",
  ])("keeps %s as the person typed it", (typed) => {
    expect(engineNamed(` ${typed} `)).toEqual({ kind: "other", name: typed });
  });
  it("reads a typed no", () => expect(engineNamed("no engine")).toEqual({ kind: "none" }));
  it("finds every listed engine by its own name", () => {
    for (const id of ENGINE_IDS)
      expect(engineNamed(engineNameOf(id))).toEqual({ kind: "listed", id });
  });
});
