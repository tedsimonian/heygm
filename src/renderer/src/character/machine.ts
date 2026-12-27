// The GM's state machine: what its face shows, from what the shell knows.
// Named states, one-shot emotes, and one parameter, busy, that runs
// independently of the state, so listening, or an emote a turn starts under,
// goes on while the GM's own turn does.
//
// It reads the shell's derived inputs (listening from voice or typing, busy
// from the firstmate_state event), so it can never drift from the store: the
// one anticipation, submit showing work before busy confirms it, ends after
// a bounded grace.
//
// This module is DOM-free and time-injected so it unit-tests in node.

import { isReplyEmote, type ReplyEmote } from "@shared/emotes";

export type FirstmateBaseState = "idle" | "listening" | "working";
export type FirstmateEmote =
  | "greet"
  | "celebrate"
  | "ponder"
  | "confused"
  | "fidget"
  // The short answers that carry no card.
  | ReplyEmote;
export type FirstmateState = FirstmateBaseState | FirstmateEmote;

export const EMOTE_DURATION_MS: Record<FirstmateEmote, number> = {
  greet: 2100,
  celebrate: 2300,
  ponder: 2800,
  confused: 2300,
  fidget: 1900,
  nod: 1400,
  salute: 1400,
  tick: 1700,
  tuck: 1800,
  aww: 2000,
};

/** After a submit, how long the anticipated working state may run ahead of
 * the busy signal before inputs reconcile it back. */
const SUBMIT_GRACE_MS = 1500;

const isEmote = (s: FirstmateState): s is FirstmateEmote => Object.hasOwn(EMOTE_DURATION_MS, s);

export type MachineSnapshot = {
  state: FirstmateState;
  busy: boolean;
  /** The GM is shortening its conversation, carried for the face only. */
  folding: boolean;
};

export type MachineInputs = {
  listening: boolean;
  busy: boolean;
  folding?: boolean;
  /** Cards cover the first mate: idle fidgets wait, and a card coming up drops a held stage-cleared fidget. */
  hidden?: boolean;
};

export class FirstmateMachine {
  private state: FirstmateState = "idle";
  private listening = false;
  private busy = false;
  private folding = false;
  private enteredAt: number;
  private fidgetAt: number;
  /** When the idle fidget delay counts from: entering idle, or the cards leaving. */
  private fidgetFrom: number;
  private hidden = false;
  /** The captain's press cleared the stage while another emote played: the fidget it plays next. */
  private pendingClearFidget = false;
  private submitGraceUntil = 0;
  /** A reply emote asked for during the Firstmate's own turn, held for its end. */
  private pendingReply: ReplyEmote | null = null;

  constructor(
    now: number,
    private random: () => number = Math.random,
  ) {
    this.enteredAt = now;
    this.fidgetFrom = now;
    this.fidgetAt = this.nextFidgetDelay();
  }

  private nextFidgetDelay(): number {
    return 9000 + this.random() * 7000;
  }

  private go(to: FirstmateState, now: number): void {
    this.state = to;
    this.enteredAt = now;
    if (to === "idle") {
      this.fidgetFrom = now;
      this.fidgetAt = this.nextFidgetDelay();
    }
  }

  stateNow(): FirstmateState {
    return this.state;
  }

  /**
   * Reconcile against the shell's derived inputs. Attention always wins -
   * listening interrupts any state, emotes included. Busy is the parameter:
   * flipping it during listening or an emote changes only the color - a
   * turn starting while an emote plays lets it finish in ember, then home is
   * working - and a turn ending while working settles home, or into the
   * reply held back during the turn, which plays as the ember cools.
   */
  setInputs(inputs: MachineInputs, now: number): void {
    const busyFell = !inputs.busy && this.busy;
    this.busy = inputs.busy;
    // The turn ended: a held reply plays now or not at all. Attention on the
    // character, or another emote still playing, drops it - the captain has
    // moved on, and an emote never interrupts another.
    const reply = busyFell ? this.pendingReply : null;
    if (busyFell) this.pendingReply = null;
    // Folding is a look over working, never a state.
    this.folding = inputs.folding ?? false;
    this.listening = inputs.listening;
    // Cards covering the first mate pause its idle fidgets; the next one
    // counts from when they leave. A card coming up, or attention, drops a
    // held stage-cleared fidget.
    const hidden = inputs.hidden ?? false;
    if (hidden && !this.hidden) this.pendingClearFidget = false;
    if (!hidden && this.hidden) this.fidgetFrom = now;
    this.hidden = hidden;
    if (inputs.listening) this.pendingClearFidget = false;

    if (inputs.listening) {
      if (this.state !== "listening") this.go("listening", now);
      return;
    }
    if (this.state === "listening") {
      // Attention left. During the submit grace the intake already ran; an
      // abandon releases home - to working when busy, idle otherwise.
      this.go(inputs.busy ? "working" : "idle", now);
      return;
    }
    if (isEmote(this.state)) {
      // Busy only colors an emote: a starting turn heats it and it plays on
      // to its end (update), a turn ending cools it in place.
      return;
    }
    if (reply) {
      this.go(reply, now);
      return;
    }
    if (this.state === "idle" && inputs.busy) {
      this.go("working", now);
      return;
    }
    if (this.state === "working" && !inputs.busy && now >= this.submitGraceUntil) {
      this.go("idle", now);
    }
  }

  /**
   * A turn was submitted: play intake into working immediately instead of
   * waiting for the busy signal, holding for a bounded grace window. A
   * playing emote is left alone - the ember shows the message was taken -
   * and returns to working when it ends inside that window.
   */
  noteSubmit(now: number): void {
    this.submitGraceUntil = now + SUBMIT_GRACE_MS;
    if (isEmote(this.state)) return;
    if (this.state !== "working") {
      this.go("working", now);
    }
  }

  /**
   * One-shot emotes fire from idle or working only; listening holds them off
   * and an emote never interrupts another.
   *
   * A reply emote answers the captain, so it lands with the answer: asked
   * for while the Firstmate's own turn runs, it is held and plays as that
   * turn ends (setInputs), whatever state the character is in meanwhile.
   * One per turn - the first asked for; another is refused.
   */
  requestEmote(name: FirstmateEmote, now: number): boolean {
    if (this.busy && isReplyEmote(name)) {
      if (this.pendingReply !== null) return this.pendingReply === name;
      this.pendingReply = name;
      return true;
    }
    if (this.state !== "idle" && this.state !== "working") return false;
    this.go(name, now);
    return true;
  }

  /**
   * The captain's own press took the last card off the stage: one fidget.
   * Attention wins, so nothing plays while listening; another
   * emote playing finishes first and the fidget follows it, unless attention
   * or a card coming up drops it meanwhile.
   */
  stageCleared(now: number): boolean {
    if (this.listening) return false;
    if (this.requestEmote("fidget", now)) return true;
    this.pendingClearFidget = true;
    return true;
  }

  /** A tap on the GM: a fidget when it has nothing else to do. */
  tap(now: number): void {
    if (this.state === "idle") this.requestEmote("fidget", now);
  }

  /**
   * The stage time at which the state would next change with no new input:
   * an emote ending, or a submit grace ending while no turn runs. Null when
   * only an input can change it. Idle fidgets are left out: they are a look,
   * not a state anyone waits on, and they wait while cards cover the
   * character anyway.
   */
  nextChangeAt(): number | null {
    if (isEmote(this.state)) {
      return this.enteredAt + EMOTE_DURATION_MS[this.state];
    }
    if (this.state === "working" && !this.busy) return this.submitGraceUntil;
    return null;
  }

  /** Advance timers and say what the face shows. */
  update(now: number): MachineSnapshot {
    if (isEmote(this.state) && now - this.enteredAt >= EMOTE_DURATION_MS[this.state]) {
      const home = this.busy || now < this.submitGraceUntil ? "working" : "idle";
      this.go(home, now);
      if (this.pendingClearFidget) {
        this.pendingClearFidget = false;
        this.requestEmote("fidget", now);
      }
    }
    if (this.state === "idle" && !this.hidden && now - this.fidgetFrom >= this.fidgetAt) {
      this.requestEmote("fidget", now);
    }
    return { state: this.state, busy: this.busy, folding: this.folding };
  }
}
