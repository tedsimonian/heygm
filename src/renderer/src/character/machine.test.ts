import { describe, expect, it } from "vitest";
import { EMOTE_DURATION_MS, FirstmateMachine } from "./machine";

// Behaviors here are the ones the captain verified live in the Lavish review
// (firstmate/data/fm3000-character-animation-prototypes-s1/report.md):
// attention always wins, busy is a parameter rather than a state, emotes are
// one-shot / guarded / directly interruptible.

function machine(random: () => number = () => 0) {
  return new FirstmateMachine(0, random);
}

describe("FirstmateMachine base reconciliation", () => {
  it("walks the attention loop", () => {
    const m = machine();
    m.setInputs({ listening: true, busy: false }, 100);
    expect(m.update(100)).toMatchObject({ state: "listening" });
    m.setInputs({ listening: false, busy: false }, 200);
    expect(m.update(200)).toMatchObject({ state: "idle" });
    m.setInputs({ listening: false, busy: true }, 300);
    expect(m.update(300)).toMatchObject({ state: "working" });
    m.setInputs({ listening: false, busy: false }, 400);
    expect(m.update(400)).toMatchObject({ state: "idle" });
  });

  it("keeps listening while busy flips - the ember is a parameter, not a state", () => {
    const m = machine();
    m.setInputs({ listening: false, busy: true }, 0);
    m.setInputs({ listening: true, busy: true }, 100);
    expect(m.update(100)).toMatchObject({ state: "listening", busy: true });
    // The turn ends mid-listening: the state must not move, only the color.
    m.setInputs({ listening: true, busy: false }, 200);
    expect(m.update(200)).toMatchObject({ state: "listening", busy: false });
  });

  it("release resolves home through busy: working when busy, idle otherwise", () => {
    const m = machine();
    m.setInputs({ listening: false, busy: true }, 0);
    m.setInputs({ listening: true, busy: true }, 100);
    m.setInputs({ listening: false, busy: true }, 200);
    expect(m.update(200)).toMatchObject({ state: "working" });
  });

  it("anticipates working on submit, then reconciles when busy never rises", () => {
    const m = machine();
    m.setInputs({ listening: true, busy: false }, 0);
    m.noteSubmit(100);
    expect(m.update(100)).toMatchObject({ state: "working" });
    // Within the grace window a false busy must not settle it home.
    m.setInputs({ listening: false, busy: false }, 600);
    expect(m.update(600).state).toBe("working");
    // After the grace window inputs win again.
    m.setInputs({ listening: false, busy: false }, 2000);
    expect(m.update(2000)).toMatchObject({ state: "idle" });
  });
});

describe("FirstmateMachine emotes", () => {
  it("fires from idle or working, never from listening or another emote", () => {
    const m = machine();
    expect(m.requestEmote("greet", 100)).toBe(true);
    expect(m.requestEmote("ponder", 200)).toBe(false); // one-shot, no queueing
    const busyMachine = machine();
    busyMachine.setInputs({ listening: false, busy: true }, 0);
    expect(busyMachine.requestEmote("celebrate", 100)).toBe(true);
    const listeningMachine = machine();
    listeningMachine.setInputs({ listening: true, busy: false }, 0);
    expect(listeningMachine.requestEmote("greet", 100)).toBe(false);
  });

  it("returns home through busy when the clip ends", () => {
    const m = machine();
    m.setInputs({ listening: false, busy: true }, 0);
    m.requestEmote("celebrate", 100);
    const t = 100 + EMOTE_DURATION_MS.celebrate + 1;
    expect(m.update(t)).toMatchObject({ state: "working" });
    const idleMachine = machine();
    idleMachine.requestEmote("greet", 100);
    const t2 = 100 + EMOTE_DURATION_MS.greet + 1;
    expect(idleMachine.update(t2)).toMatchObject({ state: "idle" });
  });

  it("is cut short directly by attention to listening", () => {
    const m = machine();
    m.requestEmote("ponder", 100);
    m.setInputs({ listening: true, busy: false }, 200);
    expect(m.update(200)).toMatchObject({ state: "listening" });
  });

  // INF-790, the captain's ask: "keep the emote animation but change the
  // color to indicate the working status, similar to how we handle the
  // 'listening' state".
  it("plays on in ember when a turn starts, then returns to working", () => {
    const m = machine();
    m.requestEmote("ponder", 100);
    m.setInputs({ listening: false, busy: true }, 200);
    expect(m.update(200)).toMatchObject({ state: "ponder", busy: true });
    const t = 100 + EMOTE_DURATION_MS.ponder + 1;
    m.setInputs({ listening: false, busy: true }, t);
    expect(m.update(t)).toMatchObject({ state: "working" });
  });

  // INF-790 answer "send": a message the captain sends leaves a playing emote
  // alone, and the emote ending inside the submit grace goes to working.
  it("plays on through a send, then anticipates working for the grace", () => {
    const m = machine();
    m.requestEmote("greet", 100);
    const sent = 100 + EMOTE_DURATION_MS.greet - 500;
    m.noteSubmit(sent);
    m.setInputs({ listening: false, busy: false }, sent);
    expect(m.update(sent)).toMatchObject({ state: "greet" });
    const ended = 100 + EMOTE_DURATION_MS.greet + 1;
    m.setInputs({ listening: false, busy: false }, ended);
    expect(m.update(ended)).toMatchObject({ state: "working" });
    // Busy never rose: the grace runs out and the character rests.
    m.setInputs({ listening: false, busy: false }, sent + 1600);
    expect(m.update(sent + 1600)).toMatchObject({ state: "idle" });
  });

  it("only cools when busy falls mid-emote - no state change", () => {
    const m = machine();
    m.setInputs({ listening: false, busy: true }, 0);
    m.requestEmote("celebrate", 100);
    m.setInputs({ listening: false, busy: false }, 200);
    expect(m.update(200)).toMatchObject({ state: "celebrate", busy: false });
  });
});

describe("FirstmateMachine folding parameter", () => {
  // INF-3011: a shortening is a look over working, so the canvas's name stays the state.
  it("never changes the state: folding only rides the snapshot", () => {
    const m = machine();
    m.setInputs({ listening: false, busy: true }, 0);
    expect(m.update(0)).toMatchObject({ state: "working", folding: false });
    m.setInputs({ listening: false, busy: true, folding: true }, 100);
    expect(m.update(100)).toMatchObject({ state: "working", folding: true });
    m.setInputs({ listening: false, busy: true, folding: false }, 4000);
    expect(m.update(4000)).toMatchObject({ state: "working", folding: false });
    const idle = machine();
    idle.setInputs({ listening: false, busy: false, folding: true }, 0);
    expect(idle.update(0)).toMatchObject({ state: "idle", folding: true });
  });
});

describe("FirstmateMachine reply emotes (captain's board verdict, 2026-09-22)", () => {
  const off = { listening: false, busy: false };
  const turn = { listening: false, busy: true };

  it("holds a reply asked for during the Firstmate's turn and plays it as the turn ends", () => {
    const m = machine();
    m.setInputs(turn, 0);
    expect(m.requestEmote("nod", 100)).toBe(true);
    // Still working: the reply lands with the answer, not in the work.
    expect(m.update(500).state).toBe("working");
    m.setInputs(off, 1000);
    expect(m.update(1000)).toMatchObject({ state: "nod", busy: false });
    expect(m.update(1000 + EMOTE_DURATION_MS.nod).state).toBe("idle");
  });

  it("keeps the reply through typing mid-turn, and plays it once the turn ends", () => {
    const m = machine();
    m.setInputs({ listening: true, busy: true }, 0);
    expect(m.requestEmote("tuck", 100)).toBe(true);
    m.setInputs(turn, 200);
    expect(m.update(200).state).toBe("working");
    m.setInputs(off, 900);
    expect(m.update(900).state).toBe("tuck");
  });

  it("drops the reply when the captain's attention is on the character as the turn ends", () => {
    const m = machine();
    m.setInputs(turn, 0);
    m.requestEmote("tick", 100);
    m.setInputs({ listening: true, busy: true }, 200);
    m.setInputs({ listening: true, busy: false }, 300);
    expect(m.update(300).state).toBe("listening");
    m.setInputs(off, 400);
    expect(m.update(400).state).toBe("idle");
    // Nothing is left over for a later turn.
    m.setInputs(turn, 500);
    m.setInputs(off, 800);
    expect(m.update(800).state).toBe("idle");
  });

  it("plays one reply per turn - the first asked for", () => {
    const m = machine();
    m.setInputs(turn, 0);
    expect(m.requestEmote("nod", 100)).toBe(true);
    expect(m.requestEmote("nod", 110)).toBe(true);
    expect(m.requestEmote("aww", 120)).toBe(false);
    m.setInputs(off, 600);
    expect(m.update(600).state).toBe("nod");
    // The next turn starts with an empty slot.
    m.update(600 + EMOTE_DURATION_MS.nod);
    m.setInputs(turn, 5000);
    expect(m.requestEmote("aww", 5100)).toBe(true);
    m.setInputs(off, 5600);
    expect(m.update(5600).state).toBe("aww");
  });

  it("leaves the shipped emotes as they were: a celebrate mid-turn plays at once", () => {
    const m = machine();
    m.setInputs(turn, 0);
    expect(m.requestEmote("celebrate", 100)).toBe(true);
    expect(m.update(100).state).toBe("celebrate");
  });

  it("never interrupts another emote: one still playing as the turn ends drops the reply", () => {
    const m = machine();
    m.setInputs(turn, 0);
    m.requestEmote("nod", 100);
    m.requestEmote("celebrate", 200);
    m.setInputs(off, 400);
    expect(m.update(400).state).toBe("celebrate");
    expect(m.update(200 + EMOTE_DURATION_MS.celebrate).state).toBe("idle");
  });

  it("plays a reply at once when no turn is running", () => {
    const m = machine();
    expect(m.requestEmote("salute", 100)).toBe(true);
    expect(m.update(100)).toMatchObject({ state: "salute" });
  });
});

describe("FirstmateMachine last-card fidget (the captain's ask: close the last card, a random fidget)", () => {
  const off = { listening: false, busy: false };
  const covered = { listening: false, busy: false, hidden: true };

  it("fidgets at once from idle", () => {
    const m = machine(() => 0.5);
    m.setInputs(off, 0);
    expect(m.stageCleared(10)).toBe(true);
    expect(m.update(10).state).toBe("fidget");
  });

  it("fidgets in the working glow and returns to working", () => {
    const m = machine();
    m.setInputs({ listening: false, busy: true }, 0);
    m.stageCleared(10);
    expect(m.update(10)).toMatchObject({ state: "fidget", busy: true });
    expect(m.update(10 + EMOTE_DURATION_MS.fidget).state).toBe("working");
  });

  it("plays right after another emote instead of cutting it", () => {
    const m = machine();
    m.setInputs(off, 0);
    m.requestEmote("celebrate", 0);
    m.stageCleared(500);
    expect(m.update(500).state).toBe("celebrate");
    expect(m.update(EMOTE_DURATION_MS.celebrate).state).toBe("fidget");
  });

  it("plays nothing while the captain types, and attention drops a waiting one", () => {
    const m = machine();
    m.setInputs({ listening: true, busy: false }, 0);
    expect(m.stageCleared(10)).toBe(false);
    m.setInputs(off, 20);
    m.requestEmote("celebrate", 20);
    m.stageCleared(30);
    m.setInputs({ listening: true, busy: false }, 40);
    m.setInputs(off, 50);
    // The next emote ends with nothing after it: the dropped fidget is gone.
    m.requestEmote("ponder", 60);
    expect(m.update(60 + EMOTE_DURATION_MS.ponder).state).toBe("idle");
  });

  it("drops a waiting fidget when a card comes up first", () => {
    const m = machine();
    m.setInputs(off, 0);
    m.requestEmote("celebrate", 0);
    m.stageCleared(100);
    m.setInputs(covered, 200);
    expect(m.update(EMOTE_DURATION_MS.celebrate).state).toBe("idle");
  });

  it("starts no idle fidget behind cards; the next counts 9-16 s from when they leave", () => {
    const m = machine(() => 0);
    m.setInputs(covered, 0);
    expect(m.update(60_000).state).toBe("idle");
    m.setInputs(off, 60_000);
    expect(m.update(60_000 + 8_999).state).toBe("idle");
    expect(m.update(60_000 + 9_000).state).toBe("fidget");
  });
});

describe("FirstmateMachine fidget", () => {
  it("fidgets by itself after idling, and on a tap when it has nothing else to do", () => {
    const m = machine(() => 0.5);
    // The idle fidget timer is 9-16s; well past it, update self-fires.
    expect(m.update(20_000).state).toBe("fidget");
    const tapped = machine(() => 0.5);
    tapped.tap(100);
    expect(tapped.update(100).state).toBe("fidget");
    const busyMachine = machine();
    busyMachine.setInputs({ listening: false, busy: true }, 0);
    busyMachine.tap(100);
    expect(busyMachine.update(100).state).toBe("working");
  });
});
