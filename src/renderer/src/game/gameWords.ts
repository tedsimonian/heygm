import { engineNameOf, isEngineId } from "@shared/engines";
import {
  type EngineChoice,
  type PathAnswers,
  type PickedAgain,
  SKILLS,
  type STORES,
} from "@shared/game/answers";
import type { EngineTarget } from "@shared/game/engineFacts";
import type { EngineNote } from "@shared/game/engineRules";
import { isOwnAnswer } from "@shared/game/ownAnswers";
import type {
  Journey,
  PathPartId,
  PathStepId,
  QuestionId,
  StepCheckId,
  StepState,
} from "@shared/game/path";
import { formatList } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";

type Words<T extends string> = Record<T, () => string>;
type One<K extends keyof PathAnswers> = Extract<NonNullable<PathAnswers[K]>, string>;

// i18n-exempt: a word players know from games, the same in every language
const NEW_GAME_PLUS = () => "New Game+";
export const STEP_WORDS: Words<PathStepId> = {
  idea: m.gameStepIdea,
  prototype: m.gameStepPrototype,
  plan: m.gameStepPlan,
  build: m.gameStepBuild,
  demo: m.gameStepDemo,
  polish: m.gameStepPolish,
  release: m.gameStepRelease,
  live: NEW_GAME_PLUS,
};
/** How a step the person is not on stands. */
export function stateWord(state: StepState): string {
  switch (state) {
    case "passed":
      return m.gameStateDone();
    case "skipped":
      return m.gameStateSkipped();
    case "needs-a-look":
      return m.gameStateLook();
    case "said":
      return m.gameStateSaid();
    case "active":
      return m.gameStateOpen();
    case "not-started":
      return m.gameStateNotYet();
  }
}
export const PART_WORDS: Words<PathPartId> = {
  you: m.gamePartYou,
  idea: m.gameStepIdea,
  mood: m.gamePartMood,
  size: m.gamePartSize,
  engine: m.gamePartEngine,
  rough: m.gamePartRough,
  look: m.gamePartLook,
  plan: m.gameStepPlan,
  build: m.gameStepBuild,
  demo: m.gameStepDemo,
  polish: m.gameStepPolish,
  release: m.gameStepRelease,
};

export const SKILL_WORDS = {
  design: m.gameSkillDesign,
  code: m.gameSkillCode,
  art: m.gameSkillArt,
  release: m.gameSkillRelease,
};
export const LEVEL_WORDS = {
  never: m.gameLevelNever,
  little: m.gameLevelLittle,
  comfortable: m.gameLevelComfortable,
  professional: m.gameLevelProfessional,
};
export const PURPOSE_WORDS: Words<One<"purpose">> = {
  fun: m.gamePurposeFun,
  learn: m.gamePurposeLearn,
  show: m.gamePurposeShow,
  sell: m.gamePurposeSell,
};
export const HOURS_WORDS: Words<One<"hours">> = {
  few: m.gameHoursFew,
  some: m.gameHoursSome,
  many: m.gameHoursMany,
};
// i18n-exempt: product names, the same in every language
const WINDOWS = () => "Windows";
// i18n-exempt: product names, the same in every language
const LINUX = () => "Linux";
export const PLATFORM_WORDS = {
  web: m.gamePlatformWeb,
  windows: WINDOWS,
  linux: LINUX,
  android: m.gamePlatformAndroid,
  console: m.gamePlatformConsole,
};
export const TARGET_WORDS: Partial<Words<EngineTarget>> = {
  web: m.gamePlatformWeb,
  windows: WINDOWS,
  linux: LINUX,
  mobile: m.gamePlatformAndroid,
  console: m.gamePlatformConsole,
};
export const targetWord = (target: EngineTarget) => TARGET_WORDS[target]?.() ?? target;

export const GENRE_WORDS: Words<One<"genre">> = {
  action2d: m.gameGenreAction2d,
  roguelike_survival2d: m.gameGenreRoguelike2d,
  puzzle_strategy2d: m.gameGenrePuzzle2d,
  rpg2d: m.gameGenreRpg2d,
  story: m.gameGenreStory,
  small3d: m.gameGenreSmall3d,
  action3d: m.gameGenreAction3d,
  strategy3d: m.gameGenreStrategy3d,
  horror: m.gameGenreHorror,
  farming: m.gameGenreFarming,
  racing: m.gameGenreRacing,
  sports: m.gameGenreSports,
  rhythm: m.gameGenreRhythm,
  idle: m.gameGenreIdle,
  not_sure: m.gameNotSure,
};
export const FEELING_WORDS = {
  calm: m.gameFeelingCalm,
  tense: m.gameFeelingTense,
  powerful: m.gameFeelingPowerful,
  curious: m.gameFeelingCurious,
  silly: m.gameFeelingSilly,
  moved: m.gameFeelingMoved,
};
export const FEATURE_WORDS = {
  physics: m.gameFeaturePhysics,
  big_world: m.gameFeatureBigWorld,
  multiplayer: m.gameFeatureMultiplayer,
  many_units: m.gameFeatureManyUnits,
  story_choices: m.gameFeatureStoryChoices,
  top_graphics: m.gameFeatureTopGraphics,
};
export const SIZE_WORDS: Words<One<"size">> = {
  tiny: m.gameSizeTiny,
  small: m.gameSizeSmall,
  medium: m.gameSizeMedium,
  large: m.gameSizeLarge,
};
export const DEVICE_WORDS: Words<One<"weakest">> = {
  old: m.gameWeakestOld,
  usual: m.gameWeakestUsual,
  strong: m.gameWeakestStrong,
};
export const CROWD_WORDS: Words<One<"busiest">> = {
  few: m.gameBusiestFew,
  dozens: m.gameBusiestDozens,
  hundreds: m.gameBusiestHundreds,
  thousands: m.gameBusiestThousands,
};
export const LOOK_WORDS: Words<One<"look">> = {
  "2d": m.gameLook2d,
  "3d": m.gameLook3d,
  realistic3d: m.gameLookRealistic,
};
export const STYLE_WORDS: Words<One<"style">> = {
  pixel: m.gameStylePixel,
  drawn: m.gameStyleDrawn,
  shapes: m.gameStyleShapes,
  paper: m.gameStylePaper,
  lowpoly: m.gameStyleLowpoly,
  toon: m.gameStyleToon,
  clay: m.gameStyleClay,
  realistic: m.gameStyleRealistic,
};
export const PALETTE_WORDS: Words<One<"palette">> = {
  dusk: m.gamePaletteDusk,
  forest: m.gamePaletteForest,
  candy: m.gamePaletteCandy,
  ink: m.gamePaletteInk,
};
export const ARTIST_WORDS: Words<One<"artist">> = {
  helpers: m.gameArtistHelpers,
  me: m.gameArtistMe,
  free: m.gameArtistFree,
  have: m.gameArtistHave,
};
export const PLAYED_WORDS: Words<One<"roughGame">> = {
  yes: m.gamePlayedYes,
  change: m.gamePlayedChange,
  not_yet: m.gamePlayedNot,
};
export const READY_WORDS: Words<One<"gamePlan">> = {
  yes: m.gamePlayedYes,
  not_yet: m.gameDoneMissing,
};
export const COMFORT_WORDS = {
  captions: m.gameComfortCaptions,
  buttons: m.gameComfortButtons,
  text: m.gameComfortText,
  colors: m.gameComfortColors,
};
// i18n-exempt: names of stores, the same in every language
const STORE_NAMES = {
  itch: "itch.io",
  steam: "Steam",
  epic: "Epic Games Store",
  googlePlay: "Google Play",
};
export const storeWord = (id: (typeof STORES)[number]) =>
  id === "website"
    ? m.gameStoreWebsite()
    : id === "console"
      ? m.gameStoreConsole()
      : STORE_NAMES[id];
export const SAFE_WORDS = {
  crash: m.gameSafeCrash,
  feedback: m.gameSafeFeedback,
  version: m.gameSafeVersion,
  rights: m.gameSafeRights,
};
export const WORK_WORDS: Words<One<"work">> = {
  agent: m.gameWorkAgent,
  visual: m.gameWorkVisual,
  code: m.gameWorkCode,
};
// i18n-exempt: names of coding languages, the same in every language
const CODE_NAMES = {
  javascript: "JavaScript",
  csharp: "C#",
  cpp: "C++",
  python: "Python",
  lua: "Lua",
  rust: "Rust",
  gdscript: "GDScript",
};
export const languageWord = (id: One<"language">) =>
  id === "none" ? m.gameLanguageNone() : CODE_NAMES[id];

/** A language's name in itself, which its own readers find in any list. */
export const ownLanguageName = (tag: string) => {
  const name = new Intl.DisplayNames([tag], { type: "language" }).of(tag) ?? tag;
  return name.charAt(0).toLocaleUpperCase(tag) + name.slice(1);
};

/** An answer given in an earlier game, in the words of its question's own options. */
export function pickWords(picks: PickedAgain): string {
  const { levels, purpose, hours, platforms, gameLanguages, comfort, stores } = picks;
  const { style, palette, artist, work, language } = picks;
  return formatList([
    ...(levels ? SKILLS.map((id) => `${SKILL_WORDS[id]()}: ${LEVEL_WORDS[levels[id]]()}`) : []),
    ...(purpose ? [PURPOSE_WORDS[purpose]()] : []),
    ...(hours ? [HOURS_WORDS[hours]()] : []),
    ...(platforms ?? []).map((id) => PLATFORM_WORDS[id]()),
    ...(gameLanguages ?? []).map(ownLanguageName),
    ...(style ? [STYLE_WORDS[style]()] : []),
    ...(palette ? [PALETTE_WORDS[palette]()] : []),
    ...(artist ? [ARTIST_WORDS[artist]()] : []),
    ...(work ? [WORK_WORDS[work]()] : []),
    ...(language ? [languageWord(language)] : []),
    ...(comfort ?? []).map((id) => COMFORT_WORDS[id]()),
    ...(stores ?? []).map(storeWord),
  ]);
}

/** The answer to a question in the words of its own options; null while there is none. */
/** An answer as the person gave it: the listed one, their own words, or both. */
export function saidWords(
  id: QuestionId,
  { answers, own }: Pick<Journey, "answers" | "own">,
): string | null {
  const words = isOwnAnswer(id) ? own[id] : undefined;
  if (!words) return listedWords(id, answers);
  const listed = id in answers ? answers[id as keyof PathAnswers] : undefined;
  // "Not sure" says nothing beside their own words.
  const empty = listed === undefined || (Array.isArray(listed) && listed.length === 0);
  return empty ? words : `${listedWords(id, answers)} · ${words}`;
}

function listedWords(id: QuestionId, answers: PathAnswers): string | null {
  switch (id) {
    case "pictures":
      return null;
    case "pitch":
    case "retry":
    case "promises":
      return answers[id] ?? null;
    case "genre":
      return answers.genre ? GENRE_WORDS[answers.genre]() : null;
    case "look":
      return answers.look ? LOOK_WORDS[answers.look]() : null;
    case "size":
      return answers.size ? SIZE_WORDS[answers.size]() : null;
    case "weakest":
      return answers.weakest ? DEVICE_WORDS[answers.weakest]() : null;
    case "busiest":
      return answers.busiest ? CROWD_WORDS[answers.busiest]() : null;
    case "feelings":
      return answers.feelings
        ? formatList(answers.feelings.map((one) => FEELING_WORDS[one]()))
        : null;
    case "features":
      return answers.features
        ? answers.features.length
          ? formatList(answers.features.map((one) => FEATURE_WORDS[one]()))
          : m.gameFeaturesNone()
        : null;
    case "engine":
      return answers.engine ? engineWords(answers.engine) : null;
    case "engineReady":
      return answers.engineReady ? m.gamePlayedYes() : null;
    case "roughGame":
    case "demoGame":
    case "wholeGame":
      return answers[id] ? PLAYED_WORDS[answers[id]]() : null;
    case "gamePlan":
    case "gamePart":
    case "released":
      return answers[id] ? READY_WORDS[answers[id]]() : null;
    case "safe":
      return answers.safe?.length ? formatList(answers.safe.map((one) => SAFE_WORDS[one]())) : null;
    default:
      return answers[id] === undefined ? null : pickWords({ [id]: answers[id] }) || m.gameNotSure();
  }
}

export const engineWords = (engine: EngineChoice): string =>
  engine.kind === "none"
    ? m.gameEngineNone()
    : engine.kind === "other"
      ? engine.name
      : isEngineId(engine.id)
        ? engineNameOf(engine.id)
        : engine.id;

/** Each question's words: what it asks, and why. */
export const QUESTION_WORDS: Record<QuestionId, { title: () => string; why: () => string }> = {
  levels: { title: m.gameLevelsTitle, why: m.gameLevelsWhy },
  purpose: { title: m.gamePurposeTitle, why: m.gamePurposeWhy },
  hours: { title: m.gameHoursTitle, why: m.gameHoursWhy },
  platforms: { title: m.gamePlatformsTitle, why: m.gamePlatformsWhy },
  gameLanguages: { title: m.gameSpeaksTitle, why: m.gameSpeaksWhy },
  pitch: { title: m.gamePitchTitle, why: m.gamePitchWhy },
  genre: { title: m.gameGenreTitle, why: m.gameGenreWhy },
  feelings: { title: m.gameFeelingsTitle, why: m.gameFeelingsWhy },
  features: { title: m.gameFeaturesTitle, why: m.gameFeaturesWhy },
  retry: { title: m.gameRetryTitle, why: m.gameRetryWhy },
  promises: { title: m.gamePromisesTitle, why: m.gamePromisesWhy },
  size: { title: m.gameSizeTitle, why: m.gameSizeWhy },
  weakest: { title: m.gameWeakestTitle, why: m.gameWeakestWhy },
  busiest: { title: m.gameBusiestTitle, why: m.gameBusiestWhy },
  pictures: { title: m.gamePicturesTitle, why: m.gamePicturesWhy },
  look: { title: m.gameLookTitle, why: m.gameLookWhy },
  style: { title: m.gameStyleTitle, why: m.gameStyleWhy },
  palette: { title: m.gamePaletteTitle, why: m.gamePaletteWhy },
  artist: { title: m.gameArtistTitle, why: m.gameArtistWhy },
  work: { title: m.gameWorkTitle, why: m.gameWorkWhy },
  language: { title: m.gameLanguageTitle, why: m.gameLanguageWhy },
  engine: { title: m.gameEngineTitle, why: m.gameEngineWhy },
  engineReady: { title: () => m.gameReadyTitle({ engine: "" }), why: () => "" },
  roughGame: { title: m.gameRoughTitle, why: m.gameRoughWhy },
  gamePlan: { title: m.gamePlanTitle, why: m.gamePlanWhy },
  gamePart: { title: m.gameBuildTitle, why: m.gameBuildWhy },
  demoGame: { title: m.gameDemoTitle, why: m.gameDemoWhy },
  comfort: { title: m.gameComfortTitle, why: m.gameComfortWhy },
  wholeGame: { title: m.gamePolishTitle, why: m.gamePolishWhy },
  stores: { title: m.gameStoresTitle, why: m.gameStoresWhy },
  safe: { title: m.gameSafeTitle, why: m.gameSafeWhy },
  released: { title: m.gameReleasedTitle, why: m.gameReleasedWhy },
};

export const CHECK_WORDS: Words<StepCheckId> = {
  helpLevel: m.gameCheckHelpLevel,
  platforms: m.gameCheckPlatforms,
  pitch: m.gameCheckPitch,
  kind: m.gameCheckKind,
  explained: m.gameCheckExplained,
  style: m.gameCheckStyle,
  pictureOwners: m.gameCheckPictureOwners,
  engineChosen: m.gameCheckEngineChosen,
  engineReady: m.gameCheckEngineReady,
  engineRuns: m.gameCheckEngineRuns,
  roughGame: m.gameCheckRough,
  gamePlan: m.gameCheckPlan,
  gamePart: m.gameCheckPart,
  demoGame: m.gameCheckDemo,
  comfort: m.gameCheckComfort,
  wholeGame: m.gameCheckWhole,
  stores: m.gameCheckStores,
  ...SAFE_WORDS,
  released: m.gameCheckReleased,
};

export function noteWords(note: EngineNote): string {
  switch (note.kind) {
    case "wrong-look":
      return m.gameNoteLook();
    case "wrong-genre":
      return m.gameNoteGenre();
    case "no-target":
      return m.gameNoteNoTarget({ place: targetWord(note.target) });
    case "experimental":
      return m.gameNoteExperimental({ place: targetWord(note.target) });
    case "wrapper":
      return m.gameNoteWrapper({ place: targetWord(note.target) });
    case "no-editor":
      return m.gameNoteNoEditor();
    case "heavy":
      return m.gameNoteHeavy();
    case "gdscript-web":
      return m.gameNoteGodotWeb();
    case "console-help":
      return m.gameNoteConsole();
    case "used-before":
      return m.gameNoteUsed();
  }
}

/** Small ideas to start from, each with the kind of game it is. */
export const IDEAS = [
  { words: m.gameIdea1, name: m.gameIdeaName1, genre: "action2d" },
  { words: m.gameIdea2, name: m.gameIdeaName2, genre: "puzzle_strategy2d" },
  { words: m.gameIdea6, name: m.gameIdeaName6, genre: "small3d" },
  { words: m.gameIdea4, name: m.gameIdeaName4, genre: "story" },
  { words: m.gameIdea3, name: m.gameIdeaName3, genre: "roguelike_survival2d" },
  { words: m.gameIdea7, name: m.gameIdeaName7, genre: "strategy3d" },
  { words: m.gameIdea8, name: m.gameIdeaName8, genre: "puzzle_strategy2d" },
  { words: m.gameIdea5, name: m.gameIdeaName5, genre: "rpg2d" },
  { words: m.gameIdea9, name: m.gameIdeaName9, genre: "action3d" },
] as const satisfies readonly { words: () => string; name: () => string; genre: One<"genre"> }[];

/** What each of these questions asks the GM for, since work has to happen before the answer. */
export const ASKS = {
  gamePlan: { button: m.gamePlanWhole, draft: m.gameDraftPlan },
  gamePart: { button: m.gameBuildPart, draft: m.gameDraftBuild },
  demoGame: { button: m.gamePlanDemo, draft: m.gameDraftDemo },
  wholeGame: { button: m.gamePolishAsk, draft: m.gameDraftPolish },
  safe: { button: m.gameSafeAsk, draft: m.gameDraftSafe },
  released: { button: m.gameReleasedAsk, draft: m.gameDraftRelease },
};

/** The work after release, which the last step offers. */
export const SORT_NOTES = { id: "listen", button: m.gameLiveListen, draft: m.gameDraftListen };
export const LIVE_ASKS = [
  { id: "crash", button: m.gameLiveCrash, draft: m.gameDraftCrash },
  { id: "update", button: m.gameLiveUpdate, draft: m.gameDraftUpdate },
] as const;
