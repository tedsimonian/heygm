import { z } from "zod";

/** The closed answers of the path's steps (docs/game-path.md, "The questions"). */
export const GAME_WAYS = ["idea", "help", "picture", "existing"] as const;
export const SKILLS = ["design", "code", "art", "release"] as const;
export const SKILL_LEVELS = ["never", "little", "comfortable", "professional"] as const;
export const PURPOSES = ["fun", "learn", "show", "sell"] as const;
export const HOURS = ["few", "some", "many"] as const;
export const PLATFORMS = ["web", "windows", "linux", "android", "console"] as const;
export const GENRES = [
  "action2d",
  "roguelike_survival2d",
  "puzzle_strategy2d",
  "rpg2d",
  "story",
  "small3d",
  "action3d",
  "strategy3d",
  "horror",
  "farming",
  "racing",
  "sports",
  "rhythm",
  "idle",
  "not_sure",
] as const;
export const FEELINGS = ["calm", "tense", "powerful", "curious", "silly", "moved"] as const;
/** What the game needs from an engine; `level_tools` and `fast_web` are never asked. */
export const FEATURES = [
  "physics",
  "big_world",
  "multiplayer",
  "many_units",
  "story_choices",
  "top_graphics",
] as const;
export const SIZES = ["tiny", "small", "medium", "large"] as const;
/** The weakest computer or phone the game must run well on. */
export const DEVICES = ["old", "usual", "strong"] as const;
/** How many things move at once in the busiest moment. */
export const CROWDS = ["few", "dozens", "hundreds", "thousands"] as const;
export const LOOKS = ["2d", "3d", "realistic3d"] as const;
export const STYLES = [
  "pixel",
  "drawn",
  "shapes",
  "paper",
  "lowpoly",
  "toon",
  "clay",
  "realistic",
] as const;
export const PALETTES = ["dusk", "forest", "candy", "ink"] as const;
/** `have`: art the person bought or made before; the GM looks at it before it makes any. */
export const ARTISTS = ["helpers", "me", "free", "have"] as const;
/** What happened when somebody played it. */
export const PLAYED = ["yes", "change", "not_yet"] as const;
export const READY = ["yes", "not_yet"] as const;
/** What lets more people play the game; empty means nothing extra. */
export const COMFORTS = ["captions", "buttons", "text", "colors"] as const;
export const STORES = ["itch", "steam", "epic", "googlePlay", "console", "website"] as const;
/** What a game needs before players come, because it is hard to add or repair once they have it. */
export const SAFE = ["crash", "feedback", "version", "rights"] as const;
export const WORK_WAYS = ["agent", "visual", "code"] as const;
export const LANGUAGES_KNOWN = [
  "none",
  "javascript",
  "csharp",
  "cpp",
  "python",
  "lua",
  "rust",
  "gdscript",
] as const;

/** The languages offered first for the game's own words; the app speaks the same ones. */
export const GAME_LANGUAGES = [
  "en",
  "zh-Hans",
  "es",
  "ja",
  "de",
  "fr",
  "pt-BR",
  "ru",
  "ko",
  "pl",
  "zh-Hant",
  "cs",
  "vi",
  "ar",
] as const;
/** More to pick from a menu. A game's file may name any language besides. */
export const MORE_GAME_LANGUAGES = [
  "it",
  "tr",
  "th",
  "id",
  "uk",
  "nl",
  "sv",
  "da",
  "nb",
  "fi",
  "el",
  "hu",
  "ro",
  "bg",
  "sk",
  "hr",
  "sr",
  "lt",
  "lv",
  "et",
  "he",
  "fa",
  "ur",
  "hi",
  "bn",
  "ta",
  "ms",
  "fil",
  "sw",
  "ca",
  "pt-PT",
  "es-419",
] as const;
const GAME_LANGUAGES_MAX = 60;
const languageTag = z
  .string()
  .max(35)
  .refine((tag) => {
    try {
      return Intl.getCanonicalLocales(tag)[0] === tag;
    } catch {
      return false;
    }
  });

export type GameWay = (typeof GAME_WAYS)[number];
export type Skill = (typeof SKILLS)[number];
export type SkillLevel = (typeof SKILL_LEVELS)[number];
export type GamePlatform = (typeof PLATFORMS)[number];
export type GameGenre = (typeof GENRES)[number];
export type EngineFeature = (typeof FEATURES)[number];
export type GameLook = (typeof LOOKS)[number];
export type GameStyle = (typeof STYLES)[number];
export type GamePalette = (typeof PALETTES)[number];

const words = (max: number) => z.string().trim().min(1).max(max);

/** The engine the person chose: one the app lists, one they typed, or none. */
export const engineChoiceSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("listed"), id: z.string().min(1).max(40) }),
  z.strictObject({ kind: z.literal("other"), name: words(80) }),
  z.strictObject({ kind: z.literal("none") }),
]);
export type EngineChoice = z.infer<typeof engineChoiceSchema>;

/** Room for a person's whole idea; a longer text is a file to attach. */
export const GAME_PITCH_MAX = 10_000;

/** Every answer is optional: a question can be skipped, and answered later. */
export const pathAnswersSchema = z
  .strictObject({
    way: z.enum(GAME_WAYS),
    levels: z.strictObject({
      design: z.enum(SKILL_LEVELS),
      code: z.enum(SKILL_LEVELS),
      art: z.enum(SKILL_LEVELS),
      release: z.enum(SKILL_LEVELS),
    }),
    purpose: z.enum(PURPOSES),
    hours: z.enum(HOURS),
    /** Empty means the person is not sure yet. */
    platforms: z.array(z.enum(PLATFORMS)).max(PLATFORMS.length),
    /** The languages the game's own words come in, the one it is written in first; empty means not sure yet. */
    gameLanguages: z.array(languageTag).max(GAME_LANGUAGES_MAX),
    pitch: words(GAME_PITCH_MAX),
    genre: z.enum(GENRES),
    feelings: z.array(z.enum(FEELINGS)).max(FEELINGS.length),
    features: z.array(z.enum(FEATURES)).max(FEATURES.length),
    retry: words(GAME_PITCH_MAX),
    /** What must stay true in the game, whatever else changes. */
    promises: words(GAME_PITCH_MAX),
    size: z.enum(SIZES),
    weakest: z.enum(DEVICES),
    busiest: z.enum(CROWDS),
    look: z.enum(LOOKS),
    style: z.enum(STYLES),
    palette: z.enum(PALETTES),
    artist: z.enum(ARTISTS),
    work: z.enum(WORK_WAYS),
    language: z.enum(LANGUAGES_KNOWN),
    engine: engineChoiceSchema,
    /** The person says the engine is on their computer, or the app found it there. */
    engineReady: z.boolean(),
    /** Whether the core game loop is fun, by someone who played it. */
    roughGame: z.enum(PLAYED),
    /** The plan for the whole game is there. */
    gamePlan: z.enum(READY),
    /** The part built in this round looks and feels finished. */
    gamePart: z.enum(READY),
    /** Whether new people enjoyed this round's demo. */
    demoGame: z.enum(PLAYED),
    /** What people did when they played a demo, in the person's words. */
    demoNotes: words(GAME_PITCH_MAX),
    comfort: z.array(z.enum(COMFORTS)).max(COMFORTS.length),
    /** Whether the whole game plays well, by someone who played all of it. */
    wholeGame: z.enum(PLAYED),
    stores: z.array(z.enum(STORES)).max(STORES.length),
    safe: z.array(z.enum(SAFE)).max(SAFE.length),
    /** The person published the game. */
    released: z.enum(READY),
  })
  .partial();
export type PathAnswers = z.infer<typeof pathAnswersSchema>;
export type AnswerId = keyof PathAnswers;

/**
 * What a person picks again from game to game (docs/game-path.md, "Your
 * choices in the next game"): who they are, how they like to work and the
 * look they like. What a game is, such as its idea, kind and size, is left
 * out, so a new game never starts as a copy of the last one.
 */
export const pickedAgainSchema = pathAnswersSchema.pick({
  levels: true,
  purpose: true,
  hours: true,
  platforms: true,
  gameLanguages: true,
  style: true,
  palette: true,
  artist: true,
  work: true,
  language: true,
  comfort: true,
  stores: true,
});
export type PickedAgain = z.infer<typeof pickedAgainSchema>;
export type PickedAgainId = keyof PickedAgain;
export const PICKED_AGAIN = Object.keys(pickedAgainSchema.shape) as [
  PickedAgainId,
  ...PickedAgainId[],
];
export const isPickedAgain = (id: string): id is PickedAgainId =>
  (PICKED_AGAIN as readonly string[]).includes(id);

/** A game's own answers to the questions above; one left open or "not sure" is no choice. */
export function picksOf(answers: PathAnswers): PickedAgain {
  const picks = { ...answers } as Record<string, unknown>;
  for (const [id, value] of Object.entries(picks))
    if (!isPickedAgain(id) || (Array.isArray(value) && value.length === 0)) delete picks[id];
  return picks as PickedAgain;
}
