import { describe, expect, it } from "vitest";
import { runOnOwnTurn, takeOwnTurn } from "./ownTurns";

/**
 * Turns of their own (src/core/ownTurns.ts), on the real event loop: the
 * freeze recorder's heartbeat is a 10 ms interval (`docs/freeze-recorder.md`),
 * so each 30 ms piece here is a stretch a beat must close.
 */
const busy = (ms: number) => {
  const end = performance.now() + ms;
  while (performance.now() < end);
};

/**
 * What ran, in order: pieces, and the beats that closed their stretches. A
 * beat with no piece since the last one closes nothing and is left out: one
 * comes whenever the computer leaves this process waiting for 10 ms, between
 * any two pieces. What it would show, a line slow to run its next piece, is
 * counted in turns of the event loop instead, whatever the clock did.
 */
function order() {
  const ran: string[] = [];
  const turnsBefore: Record<string, number> = {};
  let turns = 0;
  let counting: ReturnType<typeof setImmediate>;
  const count = () => {
    turns += 1;
    counting = setImmediate(count);
  };
  count();
  const starts = (name: string) => {
    ran.push(name);
    turnsBefore[name] = turns;
    turns = 0;
  };
  const beat = setInterval(() => {
    if (ran.length && ran.at(-1) !== "beat") ran.push("beat");
  }, 10);
  const piece = (name: string) => () => {
    starts(name);
    busy(30);
  };
  const stop = () => {
    clearInterval(beat);
    clearImmediate(counting);
  };
  return { ran, turnsBefore, starts, piece, stop };
}

/**
 * More turns than a piece takes: two, and two more for each of the 20 it may
 * leave to other work. A loop that only waits passes thousands in 10 ms.
 */
const TOO_MANY_TURNS = 60;

describe("turns of their own", () => {
  it("holds apart pieces whose waits a busy computer made late together, and the late work before them", async () => {
    const { ran, turnsBefore, starts, piece, stop } = order();
    await new Promise<void>((ended) => {
      setTimeout(() => runOnOwnTurn(piece("answers")), 2);
      setTimeout(() => {
        runOnOwnTurn(piece("pass"));
        runOnOwnTurn(() => {
          starts("end");
          ended();
        });
      }, 3);
      setTimeout(piece("board"), 4);
      busy(30);
    });
    stop();
    expect(ran).toEqual(["board", "beat", "answers", "beat", "pass", "beat", "end"]);
    for (const name of ["answers", "pass", "end"])
      expect(turnsBefore[name], name).toBeLessThan(TOO_MANY_TURNS);
  });

  it("leaves a turn that a due timer's work already holds, and takes the next", async () => {
    const { ran, turnsBefore, starts, piece, stop } = order();
    await new Promise<void>((ended) => {
      runOnOwnTurn(() => {
        starts("answers");
        ended();
      });
      // Set after the line's first immediate, so the timer comes due in the turn of its second.
      setImmediate(() => {
        setTimeout(piece("board"), 1);
        busy(3);
      });
    });
    stop();
    expect(ran).toEqual(["board", "beat", "answers"]);
    expect(turnsBefore.answers).toBeLessThan(TOO_MANY_TURNS);
  });

  it("takes its turn in the end on a loop that stays busy", async () => {
    let turns = 0;
    let busyLoop = true;
    const work = () => {
      turns += 1;
      busy(6);
      if (busyLoop) setImmediate(work);
    };
    setImmediate(work);
    await takeOwnTurn();
    busyLoop = false;
    expect(turns).toBeGreaterThan(10);
    expect(turns).toBeLessThan(TOO_MANY_TURNS);
  });

  it("leaves out a piece called off before its turn, and still runs the ones behind it", async () => {
    const ran: string[] = [];
    runOnOwnTurn(() => ran.push("first"));
    const callOff = runOnOwnTurn(() => ran.push("called off"));
    runOnOwnTurn(() => ran.push("behind"));
    callOff();
    await takeOwnTurn();
    expect(ran).toEqual(["first", "behind"]);
  });
});
