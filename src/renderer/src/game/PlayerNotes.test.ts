import type { GameView } from "@shared/game/path";
import type { PlayerNoteView } from "@shared/game/players";
import { describe, expect, it } from "vitest";
import { besideNotes, standingOf } from "./PlayerNotes";
import type { GameWork } from "./useGameTasks";

const note = (more: Partial<PlayerNoteView> = {}): PlayerNoteView => ({
  id: "n1",
  text: "slow",
  at: "2026-12-28T00:00:00.000Z",
  round: 1,
  to: "open",
  ...more,
});
const work = (state: GameWork["state"], more: object = {}): GameWork[] => [
  {
    task: {
      id: "T-1",
      status: state === "finished" ? "done" : "active",
      ...more,
    } as GameWork["task"],
    state,
  },
];
const kept = (unjoined: "waiting" | "left") => ({ delivery: { unjoined } });
const fixing = note({ taskId: "T-1" });

describe("how a player's note stands", () => {
  it("is what the person decided while no work was started", () => {
    expect(standingOf(note(), null)).toEqual({ is: "open" });
    expect(standingOf(note({ to: "later" }), [])).toEqual({ is: "later" });
  });

  it("is fixed only once its work is in the game", () => {
    expect(standingOf(fixing, work("working"))).toMatchObject({ is: "work" });
    expect(standingOf(fixing, work("you"))).toMatchObject({ is: "work" });
    expect(standingOf(fixing, work("finished", kept("waiting")))).toMatchObject({ is: "work" });
    expect(standingOf(fixing, work("finished", { closedReason: "landed" }))).toEqual({
      is: "fixed",
    });
    expect(standingOf(fixing, work("finished", { closedReason: "answered" }))).toEqual({
      is: "nothing",
    });
  });

  it("says when its work was stopped or left out", () => {
    expect(standingOf({ ...fixing, ended: "stopped" }, [])).toEqual({ is: "stopped" });
    expect(standingOf(fixing, work("finished", kept("left")))).toEqual({ is: "stopped" });
  });

  it("stays fixed when the board let go of its work, a week after", () => {
    expect(standingOf({ ...fixing, ended: "fixed" }, [])).toEqual({ is: "fixed" });
  });

  it("never says that work was stopped only because the board does not show it", () => {
    expect(standingOf(fixing, [])).toEqual({ is: "unread" });
  });

  it("offers no second helper before the board is read", () => {
    expect(standingOf(fixing, null)).toEqual({ is: "unread" });
  });

  it("takes the work a note shows out of the page's other rows", () => {
    expect(besideNotes(work("working"), { players: [fixing] } as unknown as GameView)).toEqual([]);
    expect(besideNotes(work("working"), {} as GameView)).toHaveLength(1);
  });
});
