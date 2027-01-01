import { z } from "zod";
import { notJoined, type TaskView } from "../tasks";
import { GAME_PITCH_MAX } from "./answers";

/**
 * What players said about a game (docs/game-path.md, "What players said"),
 * kept one note at a time in `game/players.json`. The person decides about
 * each: fix it now, look again in the next round, or leave the game as it is.
 * A note the person wrote is never read by a model; one the app gathered
 * ("Player messages") carries what kind it is and where it came from.
 */
export const PLAYER_NOTES_MAX = 300;

/** What a gathered note is about, the one that hurts most first. */
export const PLAYER_KINDS = ["crash", "bug", "question", "wish", "praise"] as const;
export const playerKindSchema = z.enum(PLAYER_KINDS);
export type PlayerKind = z.infer<typeof playerKindSchema>;

export const NOTE_ABOUT_MAX = 240;
/** The most places one note names; more join the last of them. */
export const NOTE_PLACES_MAX = 12;

/** How many players said it in one place, and the newest message there. */
const noteSourceSchema = z.strictObject({
  /** The place's id in this game's setup. */
  place: z.string().min(1).max(40),
  /** What the page calls it, such as `Discord: #bugs`. */
  name: z.string().min(1).max(120),
  players: z.number().int().min(1),
  link: z
    .string()
    .max(500)
    .regex(/^https:\/\//)
    .optional(),
});
export type NoteSource = z.infer<typeof noteSourceSchema>;

const playerNoteV1Schema = z.strictObject({
  id: z.string().min(1).max(40),
  /** The words as the person wrote or pasted them, or a gathered note's title. */
  text: z.string().min(1).max(GAME_PITCH_MAX),
  at: z.string().max(40),
  /** The round of Build and Demo it was said in. */
  round: z.number().int().min(1),
  /** `later` is asked again when the next round begins; `left` stays put away. */
  to: z.enum(["open", "later", "left"]),
  /** The work that fixes it. How far it is, is read from the task and never kept here. */
  taskId: z.string().max(64).optional(),
});

export const playerNoteSchema = playerNoteV1Schema.extend({
  /** Only on a note the app gathered, so a note without it is the person's own. */
  kind: playerKindSchema.optional(),
  /** One plain sentence about it. */
  about: z.string().max(NOTE_ABOUT_MAX).optional(),
  /** The call a crash stopped in, which tells two crashes apart. */
  frame: z.string().max(100).optional(),
  from: z.array(noteSourceSchema).max(NOTE_PLACES_MAX).optional(),
  /** When the newest message on it was written. */
  newest: z.string().max(40).optional(),
});
export type PlayerNote = z.infer<typeof playerNoteSchema>;

/** A note as a page gets it. How its work ended is read from the task's own record, since the board lets go of closed work after a week. */
export const playerNoteViewSchema = playerNoteSchema.extend({
  ended: z.enum(["fixed", "nothing", "stopped"]).optional(),
});
export type PlayerNoteView = z.infer<typeof playerNoteViewSchema>;

/**
 * How the work on a note ended, however long ago, and nothing while it goes on.
 * It is `fixed` only when a change was joined to the game: a helper that only
 * answered is done too, and added nothing.
 */
export function noteEnd(
  task: (Parameters<typeof notJoined>[0] & Pick<TaskView, "closedReason">) | undefined,
): PlayerNoteView["ended"] {
  if (!task) return undefined;
  if (task.status === "dropped" || notJoined(task, "left")) return "stopped";
  if (task.status !== "done" || notJoined(task)) return undefined;
  const { closedReason, delivery } = task;
  const joined =
    closedReason === "landed" ||
    closedReason === "merged" ||
    delivery?.landedMode !== undefined ||
    delivery?.ci === "merged";
  return joined ? "fixed" : "nothing";
}

/** `game/players.json`. */
export const PLAYERS_VERSION = 2;
export type PlayersFile = { version: typeof PLAYERS_VERSION; notes: PlayerNote[] };
/** Version 1 held only what the person wrote; it opens as it is and is saved as version 2. */
export const playersFileSchema = z.union([
  z.strictObject({
    version: z.literal(PLAYERS_VERSION),
    notes: z.array(playerNoteSchema).max(PLAYER_NOTES_MAX),
  }),
  z
    .strictObject({
      version: z.literal(1),
      notes: z.array(playerNoteV1Schema).max(PLAYER_NOTES_MAX),
    })
    .transform(({ notes }): PlayersFile => ({ version: PLAYERS_VERSION, notes })),
]);

export const playersChangeSchema = z.strictObject({
  /** What players said, a note on each line. */
  add: z.string().max(GAME_PITCH_MAX).optional(),
  set: z.strictObject({ id: playerNoteSchema.shape.id, to: playerNoteSchema.shape.to }).optional(),
});
export type PlayersChange = z.infer<typeof playersChangeSchema>;

const sameWords = (text: string) => text.toLowerCase().replace(/\s+/g, " ");

/** One note for each line, without its bullet or number; a line that is there twice is one note. */
export function noteLines(words: string): string[] {
  const lines = words
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*•]|\d{1,3}[.)])\s+/, "").trim())
    .filter(Boolean);
  const seen = new Set<string>();
  return lines.filter((line) => {
    const same = sameWords(line);
    return !seen.has(same) && Boolean(seen.add(same));
  });
}

export function changeNotes(
  notes: readonly PlayerNote[],
  { add, set }: PlayersChange,
  now: {
    at: string;
    round: number;
    id: () => string;
    ended: (taskId: string) => PlayerNoteView["ended"];
  },
): PlayerNote[] {
  // The same words again are news only once the first note was dealt with, not while it is worked on.
  const waiting = new Set(
    notes
      .filter(({ to, taskId }) => to === "open" && !(taskId && now.ended(taskId)))
      .map(({ text }) => sameWords(text)),
  );
  const added = noteLines(add ?? "")
    .filter((text) => !waiting.has(sameWords(text)))
    .map((text): PlayerNote => ({ id: now.id(), text, at: now.at, round: now.round, to: "open" }));
  const kept = notes.map((note) => {
    if (note.id !== set?.id) return note;
    // Deciding again starts over, so work that was left out no longer counts for it.
    const { taskId: _, ...rest } = note;
    return { ...rest, to: set.to };
  });
  return [...kept, ...added];
}

/** How many players said it, over every place. */
export const playersOf = ({ from }: Pick<PlayerNote, "from">): number =>
  (from ?? []).reduce((sum, { players }) => sum + players, 0);

/** The person's own notes first, then what hurts most, and then what the most players said. */
export function byWeight(a: PlayerNote, b: PlayerNote): number {
  const rank = ({ kind }: PlayerNote) => (kind ? PLAYER_KINDS.indexOf(kind) : -1);
  return rank(a) - rank(b) || playersOf(b) - playersOf(a);
}

/** A new round asks again about what was put off. */
export const askAgain = (notes: readonly PlayerNote[]): PlayerNote[] =>
  notes.map((note) => (note.to === "later" ? { ...note, to: "open" } : note));
