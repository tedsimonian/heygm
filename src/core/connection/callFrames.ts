import type { CallLive } from "@shared/liveVoice";
import type { FrameAbout } from "./outbox";

/** The answers a phone or window waits on to open a call and to know its speech is heard. */
const CALL_ANSWERS: ReadonlySet<string> = new Set([
  "gm:settings:live-voice",
  "gm:call:start",
  "gm:call:audio",
  "gm:call:card",
  "gm:call:moved",
  "gm:call:output",
  "gm:call:end",
]);

export function answerAbout(channel: string): FrameAbout {
  return CALL_ANSWERS.has(channel) ? "call" : "result";
}

/**
 * A move, a lit button and an opened browser name a card or a task that a
 * push still on its way may be bringing, so they keep their place behind it;
 * everything else a call says stands on its own.
 */
export function callLiveAbout(live: CallLive): FrameAbout {
  return live.kind === "move" || live.kind === "armed" || live.kind === "browser" ? "live" : "call";
}
