import { z } from "zod";
import {
  callAudioSchema,
  callMovedSchema,
  callOutputSchema,
  callStartedSchema,
  callStartSchema,
  liveVoiceSetSchema,
  liveVoiceViewSchema,
} from "../liveVoice";
import { liveVoiceStyleSetSchema } from "../liveVoiceStyle";
import { type ChannelDeclaration, okSchema } from "./common";

const callIdSchema = z.string().min(1).max(64);

/**
 * Live voice models and a call with the GM (docs/live-voice.md).
 * As with Decisions, the Gemini key has its own write-only call and no
 * answer ever carries it. A call's channels are a window's own: its pushes
 * go back to the window or connection that started it (`gm:call:live`).
 */
export const callChannels = {
  "gm:settings:live-voice": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: liveVoiceViewSchema,
  },
  /** A pick from Settings; a new pick holds one test call and is kept only once it passed. */
  "gm:settings:live-voice:set": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([liveVoiceSetSchema]),
    response: liveVoiceViewSchema,
  },
  /**
   * How calls sound: the pace, the wait or one model's speaker
   * (`src/shared/contract-changes/live-voice-style.md`). It changes no pick or
   * approval, so it holds no test call; a call open now moves to it at its next pause.
   */
  "gm:settings:live-voice:style": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([liveVoiceStyleSetSchema]),
    response: liveVoiceViewSchema,
  },
  /** The person's own Gemini key, write-only: the answer is the list as it now stands. */
  "gm:live-voice:key:set": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([z.string().min(1).max(512)]),
    response: liveVoiceViewSchema,
  },
  "gm:live-voice:key:remove": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: liveVoiceViewSchema,
  },
  /** Whether the GM's computer offers calls: every build does but a stable build from before calls left alpha. */
  "gm:call:shown": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: z.object({ shown: z.boolean() }),
  },
  /** Starts a call on the picked model; its window hears it on `gm:call:live`. */
  "gm:call:start": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([callStartSchema]),
    response: callStartedSchema,
  },
  /**
   * A piece of the person's speech, 16 kHz 16-bit mono as base64; never kept. `heardAt` is when the home heard it, in
   * ms on the home's own clock, so only the time between two answers means anything (`call-speech-heard-at.md`).
   */
  "gm:call:audio": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([callIdSchema, callAudioSchema]),
    response: okSchema.extend({ heardAt: z.number().optional() }),
  },
  /** The card now in front, or none, which the voice knows from then on. */
  "gm:call:card": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([callIdSchema, z.string().min(1).max(128).nullable()]),
    response: okSchema,
  },
  /** Where the phone that started the call plays the voice now, at the call's start and on each change. */
  "gm:call:output": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([callIdSchema, callOutputSchema]),
    response: okSchema,
  },
  /** What the window's run of a voice move came to, which the voice says. */
  "gm:call:moved": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([callIdSchema, z.string().min(1).max(128), callMovedSchema]),
    response: okSchema,
  },
  "gm:call:end": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([callIdSchema]),
    response: okSchema,
  },
} as const satisfies Record<string, ChannelDeclaration>;
