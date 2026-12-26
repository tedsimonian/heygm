import type { EngineChoice, PathAnswers } from "./answers";
import {
  ENGINE_IDS,
  ENGINES,
  type EngineFacts,
  type EngineId,
  type EngineTarget,
} from "./engineFacts";

/**
 * Which engines suit a game (docs/game-path.md, "The engine step"). Only the
 * game decides: its type, look, features and platforms. Cost, license and how
 * well an agent controls an engine never do. What the person knows settles
 * calls that are nearly tied, and the person may always choose otherwise.
 */
const WEIGHTS = { genre: 35, features: 25, look: 20, platform: 20 };
/** Engines this near the best score are a tie on the game itself. */
const CLOSE = 5;
const SOLID = 60;

export type EngineQuestion = {
  answers: PathAnswers;
  /** Engines the person's other games use. */
  past?: readonly EngineId[];
};

/** Something the person should know about an engine for this game; none changes the suggestion. */
export type EngineNote =
  | {
      kind:
        | "wrong-look"
        | "wrong-genre"
        | "heavy"
        | "gdscript-web"
        | "console-help"
        | "used-before";
    }
  | { kind: "no-target" | "experimental" | "wrapper"; target: EngineTarget };

export type EngineSuggestion = {
  /** Set when a plain web page could carry the game. */
  noEngine: "story" | "puzzle" | null;
  top: EngineId | null;
  second: EngineId | null;
  /** Engines that scored almost as well as the first. */
  also: EngineId[];
  /** The two suggestions are nearly tied. */
  close: boolean;
};

export function targetsOf(answers: PathAnswers): EngineTarget[] {
  return (answers.platforms ?? []).map((platform) =>
    platform === "android" ? "mobile" : platform,
  );
}

const onlyWeb = (targets: readonly EngineTarget[]) => targets.length === 1 && targets[0] === "web";

function noEngineReason(answers: PathAnswers): EngineSuggestion["noEngine"] {
  if (!onlyWeb(targetsOf(answers)) || answers.size !== "tiny" || answers.features?.length)
    return null;
  if (answers.genre === "story") return "story";
  return answers.genre === "puzzle_strategy2d" && answers.look === "2d" ? "puzzle" : null;
}

/** Why an engine cannot make this game, or nothing. */
function misfits(facts: EngineFacts, answers: PathAnswers): EngineNote[] {
  const out: EngineNote[] = [];
  if (answers.look && facts.look[answers.look] < 2) out.push({ kind: "wrong-look" });
  if (answers.genre && answers.genre !== "not_sure" && facts.genre[answers.genre] < 2)
    out.push({ kind: "wrong-genre" });
  for (const target of targetsOf(answers))
    if (facts.targets[target] === 0) out.push({ kind: "no-target", target });
  return out;
}

const mean = (values: readonly number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

export function engineScore(facts: EngineFacts, answers: PathAnswers): number {
  let points = 0;
  let possible = 0;
  const add = (weight: number, value: number) => {
    points += (weight * value) / 5;
    possible += weight;
  };
  add(
    WEIGHTS.genre,
    answers.genre && answers.genre !== "not_sure"
      ? facts.genre[answers.genre]
      : mean(Object.values(facts.genre)),
  );
  add(WEIGHTS.look, answers.look ? facts.look[answers.look] : mean(Object.values(facts.look)));
  if (answers.features?.length)
    add(WEIGHTS.features, mean(answers.features.map((feature) => facts.features[feature])));
  const targets = targetsOf(answers);
  if (targets.length)
    add(WEIGHTS.platform, 5 * mean(targets.map((target) => facts.targets[target] / 2)));
  // A browser-only game needs a small, fast download.
  if (onlyWeb(targets)) add(15, facts.features.fast_web);
  return Math.round((1000 * points) / possible) / 10;
}

/** Orders engines nearly tied on the game by what suits the person. */
function personalFit(id: EngineId, { answers, past = [] }: EngineQuestion): number {
  const facts = ENGINES[id];
  let fit = past.includes(id) ? 2 : 0;
  if (answers.language && facts.langs.includes(answers.language)) fit += 1;
  if (answers.work && answers.work !== "agent") fit += facts.work[answers.work] / 5;
  if (isBeginner(answers)) fit += facts.ease / 5;
  return fit;
}

export const isBeginner = (answers: PathAnswers): boolean =>
  answers.levels?.code === "never" || answers.levels?.code === "little";

const featureTotal = (id: EngineId) =>
  Object.values(ENGINES[id].features).reduce((sum, v) => sum + v, 0);

export function suggestEngines(question: EngineQuestion): EngineSuggestion {
  const { answers } = question;
  const targets = targetsOf(answers);
  const noEngine = noEngineReason(answers);
  const scored = ENGINE_IDS.filter((id) => misfits(ENGINES[id], answers).length === 0)
    .map((id) => ({ id, score: engineScore(ENGINES[id], answers) }))
    .sort((a, b) => b.score - a.score || byName(a.id, b.id));
  // An engine whose support for a needed platform is experimental goes below the solid ones.
  const isSolid = (entry: { id: EngineId; score: number }) =>
    entry.score >= SOLID && !targets.some((target) => ENGINES[entry.id].targets[target] === 1);
  const kept = [...scored.filter(isSolid), ...scored.filter((entry) => !isSolid(entry))];
  const best = kept[0];
  if (!best) return { noEngine, top: null, second: null, also: [], close: false };
  const tied = kept
    .filter((entry) => best.score - entry.score < CLOSE && isSolid(entry) === isSolid(best))
    .sort(
      (a, b) =>
        personalFit(b.id, question) - personalFit(a.id, question) ||
        b.score - a.score ||
        featureTotal(b.id) - featureTotal(a.id) ||
        byName(a.id, b.id),
    );
  const top = tied[0] ?? best;
  const others = kept.filter((entry) => ENGINES[entry.id].family !== ENGINES[top.id].family);
  let second = others[0];
  // For a browser-only game, one of the two is always built for the browser.
  if (onlyWeb(targets) && !ENGINES[top.id].webNative)
    second = others.find((entry) => ENGINES[entry.id].webNative && entry.score >= SOLID) ?? second;
  return {
    noEngine,
    top: top.id,
    second: second?.id ?? null,
    also: tied.filter((entry) => entry !== top && entry !== second).map((entry) => entry.id),
    close:
      second !== undefined &&
      isSolid(second) === isSolid(top) &&
      Math.abs(top.score - second.score) < CLOSE,
  };
}

function byName(a: EngineId, b: EngineId): number {
  return ENGINES[a].name < ENGINES[b].name ? -1 : 1;
}

/** What to say about an engine for this game, worst first. */
export function engineNotes(id: EngineId, { answers, past = [] }: EngineQuestion): EngineNote[] {
  const facts = ENGINES[id];
  const notes = misfits(facts, answers);
  const targets = targetsOf(answers);
  for (const target of targets) {
    if (facts.targets[target] === 1 && target === "console") notes.push({ kind: "console-help" });
    else if (facts.targets[target] === 1) notes.push({ kind: "experimental", target });
    if (facts.targets[target] === 1.5) notes.push({ kind: "wrapper", target });
  }
  if (facts.heavy) notes.push({ kind: "heavy" });
  if (id === "godot" && targets.includes("web")) notes.push({ kind: "gdscript-web" });
  if (past.includes(id)) notes.push({ kind: "used-before" });
  return notes;
}

/** What an engine does well for this game: its best features among those asked for. */
export function engineStrengths(id: EngineId, answers: PathAnswers) {
  const facts = ENGINES[id];
  const genre = answers.genre && answers.genre !== "not_sure" ? answers.genre : null;
  return {
    genre: genre && facts.genre[genre] >= 4 ? genre : null,
    features: (answers.features ?? []).filter((feature) => facts.features[feature] >= 4),
    targets: targetsOf(answers).filter((target) => facts.targets[target] === 2),
    levelTools: facts.features.level_tools >= 5,
    easy: facts.ease >= 4,
    slowToLearn: facts.ease <= 2,
  };
}

const keyOf = (name: string) =>
  [...name.normalize("NFC").toLowerCase()].filter((c) => /[\p{L}\p{N}]/u.test(c)).join("");

const ALIASES: Record<string, EngineId> = {
  unity6: "unity",
  unity3d: "unity",
  unrealengine: "unreal",
  unrealengine5: "unreal",
  ue5: "unreal",
  godotengine: "godot",
  godot4: "godot",
  love2d: "love",
  love: "love",
  construct: "construct",
  gamemakerstudio: "gamemaker",
  gamemakerstudio2: "gamemaker",
  rpgmaker: "rpgmaker",
  babylon: "babylonjs",
  phaser3: "phaser",
  phaser4: "phaser",
};
const NO_ENGINE_NAMES = new Set(["none", "noengine", "plainwebcode", "plainwebpage"]);

/**
 * The engine a typed name means. Whole names only: a near match could be a
 * different engine, so anything else stays the name the person typed.
 */
export function engineNamed(name: string): EngineChoice {
  const key = keyOf(name);
  if (NO_ENGINE_NAMES.has(key)) return { kind: "none" };
  const id =
    ENGINE_IDS.find((candidate) => keyOf(ENGINES[candidate].name) === key) ??
    (Object.hasOwn(ALIASES, key) ? ALIASES[key] : undefined);
  return id ? { kind: "listed", id } : { kind: "other", name: name.trim() };
}

export const isEngineId = (id: string): id is EngineId =>
  (ENGINE_IDS as readonly string[]).includes(id);
