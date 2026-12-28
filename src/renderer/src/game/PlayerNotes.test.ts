import type { GameView } from "@shared/game/path";
import type { PlayerNote } from "@shared/game/players";
import { describe, expect, it } from "vitest";
import { besideNotes, standingOf } from "./PlayerNotes";
import type { GameWork } from "./useGameTasks";

const note = (more: Partial<PlayerNote> = {}): PlayerNote => ({
  id: "n1",
  text: "slow",
  at: "2026-12-28T00:00:00.000Z",
  round: 1,
  to: "open",
  ...more,
});
const work = (state: GameWork["state"], apart?: GameWork["apart"]): GameWork[] => [
  { task: { id: "T-1" } as GameWork["task"], state, ...(apart ? { apart } : {}) },
];
const fixing = note({ taskId: "T-1" });

describe("how a player's note stands", () => {
  it("is what the person decided while no work was started", () => {
    expect(standingOf(note(), null)).toEqual({ is: "open" });
    expect(standingOf(note({ to: "later" }), [])).toEqual({ is: "later" });
  });

  it("is fixed only once its work is in the game", () => {
    expect(standingOf(fixing, work("working"))).toMatchObject({ is: "work" });
    expect(standingOf(fixing, work("you"))).toMatchObject({ is: "work" });
    expect(standingOf(fixing, work("finished", "yet"))).toMatchObject({ is: "work" });
    expect(standingOf(fixing, work("finished"))).toEqual({ is: "fixed" });
  });

  it("says when its work was stopped or left out", () => {
    expect(standingOf(fixing, [])).toEqual({ is: "stopped" });
    expect(standingOf(fixing, work("finished", "left"))).toEqual({ is: "stopped" });
  });

  it("offers no second helper before the board is read", () => {
    expect(standingOf(fixing, null)).toEqual({ is: "unread" });
  });

  it("takes the work a note shows out of the page's other rows", () => {
    expect(besideNotes(work("working"), { players: [fixing] } as unknown as GameView)).toEqual([]);
    expect(besideNotes(work("working"), {} as GameView)).toHaveLength(1);
  });
});
