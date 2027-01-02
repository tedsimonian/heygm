import * as m from "@shared/i18n/messages.generated";
import { expect, it } from "vitest";
import { onwardOf } from "./GoOn";

const work = (...states: ("you" | "working" | "finished" | "next")[]) =>
  states.map((state) => ({ state }));

it("puts the person's turn before the work, and the work before the next step", () => {
  const game = { step: "build", playable: true } as const;
  expect(onwardOf(game, work("working", "you"))).toEqual({ words: m.gameWorkYou(), now: "you" });
  expect(onwardOf(game, work("finished", "working"))).toEqual({
    words: m.gameGoSee(),
    now: "working",
  });
  expect(onwardOf(game, work("finished", "next"))).toEqual({
    words: m.gameGoNext({ step: m.gameStepBuild() }),
    now: "next",
  });
});

it("asks for a try only once there is something to play", () => {
  expect(onwardOf({ step: "prototype", playable: true }, [])).toEqual({
    words: m.gameGoTry(),
    now: "you",
  });
  expect(onwardOf({ step: "demo", playable: true }, [])).toEqual({
    words: m.gameGoShow(),
    now: "you",
  });
  expect(onwardOf({ step: "prototype", playable: false }, []).now).toBe("next");
});

it("opens the Roadmap for a game with no step yet", () => {
  expect(onwardOf({ step: null }, [])).toEqual({ words: m.gameGoOpen(), now: "next" });
});
