import { z } from "zod";
import { type AnswerId, GAME_PITCH_MAX } from "./answers";

/**
 * The questions a person may answer in their own words instead of a listed
 * answer, or beside it (docs/game-path.md, "Your own answer"). `one`: the
 * question has one answer, so the words take the place of the listed one.
 */
const OWN = {
  levels: "beside",
  purpose: "one",
  hours: "one",
  platforms: "beside",
  gameLanguages: "beside",
  genre: "one",
  feelings: "beside",
  features: "beside",
  size: "one",
  weakest: "one",
  busiest: "one",
  look: "one",
  style: "one",
  palette: "one",
  artist: "one",
  work: "one",
  language: "one",
  comfort: "beside",
  stores: "beside",
} as const satisfies Partial<Record<AnswerId, "one" | "beside">>;
export type OwnAnswerId = keyof typeof OWN;
const OWN_IDS = Object.keys(OWN) as [OwnAnswerId, ...OwnAnswerId[]];
export const isOwnAnswer = (id: string): id is OwnAnswerId => id in OWN;
export const takesPlace = (id: OwnAnswerId): boolean => OWN[id] === "one";

const ownWords = z.string().trim().min(1).max(GAME_PITCH_MAX);
export const ownAnswersSchema = z.partialRecord(z.enum(OWN_IDS), ownWords);
export type OwnAnswers = z.infer<typeof ownAnswersSchema>;
/** Words to keep, or `null` to take them away. */
export const ownChangeSchema = z.partialRecord(z.enum(OWN_IDS), ownWords.nullable());

/**
 * The questions whose listed answers may all miss what the person has in
 * mind, so a model may think of new ones. The others ask about the person or
 * their computer, which nothing can be invented for.
 */
export const FRESH_QUESTIONS = [
  "genre",
  "feelings",
  "features",
  "retry",
  "size",
  "look",
  "style",
  "palette",
] as const;
export type FreshQuestionId = (typeof FRESH_QUESTIONS)[number];
export const isFreshQuestion = (id: string): id is FreshQuestionId =>
  (FRESH_QUESTIONS as readonly string[]).includes(id);

/** One new choice: its name, what it means for this game, and a small drawing where looks matter. */
export const freshChoiceSchema = z.object({
  title: z.string().trim().min(1).max(80),
  about: z.string().trim().min(1).max(300),
  /** An SVG document, shown only as a picture, where nothing in it can run. */
  picture: z.string().max(12_000).optional(),
});
export type FreshChoice = z.infer<typeof freshChoiceSchema>;
/** What a chosen one says as an answer. */
export const freshWords = ({ title, about }: FreshChoice) => `${title}: ${about}`;

export const freshAskSchema = z.strictObject({
  question: z.enum(FRESH_QUESTIONS),
  /** The question as the person reads it, so the answers come in their language. */
  asked: z.string().min(1).max(400),
  /** What the person has seen and passed over. */
  seen: z.array(z.string().max(400)).max(60),
  /** What they typed so far, if anything. */
  words: z.string().max(GAME_PITCH_MAX),
});
export type FreshAsk = z.infer<typeof freshAskSchema>;
