import { engineNameOf, isEngineId } from "@shared/engines";
import type { EngineChoice } from "@shared/game/answers";
import type { Journey, OpenStepId } from "@shared/game/path";
import { GUIDED_STORES, STORE_GUIDES } from "@shared/game/storeGuides";

/**
 * The pages the path writes in a game's `game/` folder, one per part
 * of the plan (docs/game-path.md, "The files"). Helpers read them before they work,
 * so they stay English, and each says only what the person answered.
 */
// i18n-exempt: pages the studio reads, written in English
const LEVEL = {
  never: "has never done it",
  little: "has done a little",
  comfortable: "is comfortable",
  professional: "is a professional",
};
// i18n-exempt: pages the studio reads, written in English
const PURPOSE = {
  fun: "for fun",
  learn: "to learn",
  show: "to show people",
  sell: "to sell",
};
// i18n-exempt: pages the studio reads, written in English
const HOURS = { few: "1 to 3", some: "4 to 10", many: "more than 10" };
// i18n-exempt: pages the studio reads, written in English
const GENRE = {
  action2d: "2D action or platformer",
  roguelike_survival2d: "2D roguelike or survival",
  puzzle_strategy2d: "2D puzzle, card or strategy",
  rpg2d: "2D role-playing game",
  story: "story game",
  small3d: "small 3D game",
  action3d: "big 3D action or adventure",
  strategy3d: "3D strategy or simulation",
  horror: "horror",
  farming: "farming or cozy life",
  racing: "racing",
  sports: "sports",
  rhythm: "music and rhythm",
  idle: "idle, it grows while the player is away",
  not_sure: "not decided yet",
};
// i18n-exempt: pages the studio reads, written in English
const FEATURE = {
  physics: "things that fall, bounce and push",
  big_world: "a big open world",
  multiplayer: "several players",
  many_units: "many characters at once",
  story_choices: "story choices",
  top_graphics: "very realistic graphics",
};
// i18n-exempt: pages the studio reads, written in English
const SIZE = {
  tiny: "tiny, a few minutes of play",
  small: "small, under an hour",
  medium: "medium, a few hours",
  large: "large, many hours",
};
// i18n-exempt: pages the studio reads, written in English
const DEVICE = {
  old: "an old computer or phone",
  usual: "a usual one, a few years old",
  strong: "a strong gaming computer",
};
// i18n-exempt: pages the studio reads, written in English
const CROWD = {
  few: "fewer than 10",
  dozens: "dozens",
  hundreds: "hundreds",
  thousands: "thousands",
};
// i18n-exempt: pages the studio reads, written in English
const LOOK = { "2d": "2D", "3d": "3D, stylized", realistic3d: "3D, realistic" };
// i18n-exempt: pages the studio reads, written in English
const STYLE = {
  pixel: "pixel art",
  drawn: "hand-drawn",
  shapes: "simple shapes",
  paper: "paper cut-outs",
  lowpoly: "low-poly",
  toon: "cartoon with flat light",
  clay: "clay or toy-like",
  realistic: "realistic",
};
// i18n-exempt: pages the studio reads, written in English
const PALETTE = {
  dusk: "dusk: deep blue, plum, warm yellow light",
  forest: "forest: dark green, moss, cream",
  candy: "candy: pink, mint, sunny yellow",
  ink: "ink: black, paper white, one red",
};
// i18n-exempt: pages the studio reads, written in English
const ARTIST = {
  helpers: "the GM makes it; ask before a costly job",
  me: "the person makes it",
  free: "free asset packs, each with its license written down",
  have: "the person already has some; look at it before making any, and ask where it is",
};
// i18n-exempt: pages the studio reads, written in English
const WORK = {
  agent: "the GM builds it; the person plays and decides",
  visual: "the person wants a visual editor",
  code: "the person wants to write code",
};

// i18n-exempt: pages the studio reads, written in English
const PLAYED = {
  yes: "played, and people want more",
  change: "played, and the person wants to change something first",
  not_yet: "nobody has played it yet",
};
// i18n-exempt: pages the studio reads, written in English
const WHOLE = {
  yes: "yes, somebody played all of it",
  change: "played, and something must change first",
  not_yet: "nobody has played all of it yet",
};
// i18n-exempt: pages the studio reads, written in English
const COMFORT = {
  captions: "text on screen for every sound that matters",
  buttons: "buttons the player can change",
  text: "bigger text",
  colors: "nothing shown by color alone",
};
// i18n-exempt: pages the studio reads, written in English
const STORE = {
  itch: "itch.io",
  steam: "Steam",
  epic: "Epic Games Store",
  googlePlay: "Google Play",
  console: "a console store",
  website: "their own website",
};
// i18n-exempt: pages the studio reads, written in English
const SAFETY = {
  crash: "crash reports that ask the player first",
  feedback: "one clear place for feedback",
  version: "a version number players see, with each version's files kept",
  rights: "everything they did not make may be used in this game",
};
// i18n-exempt: pages the studio reads, written in English
const OPEN = "_Not answered yet._";

function page(title: string, rows: readonly (readonly [string, string | undefined])[]): string {
  return [
    `# ${title}`,
    "",
    ...rows.map(([label, value]) => `- **${label}:** ${value ?? OPEN}`),
    "",
  ].join("\n");
}

export function engineName(choice: EngineChoice): string {
  // i18n-exempt: a page the studio reads, written in English
  if (choice.kind === "none") return "no engine, plain code";
  if (choice.kind === "other") return choice.name;
  return isEngineId(choice.id) ? engineNameOf(choice.id) : choice.id;
}

/** One line, so a person's words never open a heading or a list of their own. */
const line = (words: string | undefined) => words?.replace(/\s+/g, " ").trim();

/** A listed answer with the person's own words, which win where the two differ. */
// i18n-exempt: pages the studio reads, written in English
const both = (listed: string | undefined, own: string | undefined) =>
  own === undefined
    ? listed
    : listed
      ? `${listed}; and in their words: ${line(own)}`
      : `in their words: ${line(own)}`;

/** A row only once it is answered: helpers never read about a question that few games need. */
const answered = (label: string, value: string | undefined) =>
  value === undefined ? [] : [[label, value] as const];

const list = (values: readonly string[] | undefined, none: string) =>
  values === undefined ? undefined : values.length ? values.join(", ") : none;

/** The look the person picked, as a helper's brief says it; undefined while they picked none. */
export function lookWords({
  answers: a,
  own,
}: Pick<Journey, "answers" | "own">): string | undefined {
  const parts = [
    both(a.style && STYLE[a.style], own.style),
    both(a.palette && PALETTE[a.palette], own.palette),
  ].filter((part) => part !== undefined);
  return parts.length ? parts.join("; ") : undefined;
}

export function gamePages(journey: Journey): Record<string, string> {
  const { answers: a, own, steps } = journey;
  const pages: Record<string, string> = {};
  const levels = a.levels;
  const ended = (step: OpenStepId) => steps[step] !== undefined && steps[step].state !== "active";
  // The GM needs the engine and the look while their steps still run, to build what ends them.
  const due = (page: string, step: OpenStepId, answer: unknown) =>
    ended(step) || answer !== undefined || journey.pages[page] !== undefined;
  if (due("setup.md", "idea", undefined)) {
    // i18n-exempt: a page the studio reads, written in English
    pages["setup.md"] = page(`${line(journey.name)}: setup`, [
      ...(own.levels ? [["What they know, in their words", line(own.levels)] as const] : []),
      ["Game design", levels && LEVEL[levels.design]],
      ["Code", levels && LEVEL[levels.code]],
      ["Art and sound", levels && LEVEL[levels.art]],
      ["Releasing a game", levels && LEVEL[levels.release]],
      ["Made", both(a.purpose && PURPOSE[a.purpose], own.purpose)],
      ["Hours a week", both(a.hours && HOURS[a.hours], own.hours)],
      ["Plays on", both(list(a.platforms, "not sure yet"), own.platforms)],
      [
        "Written in",
        both(a.gameLanguages && (a.gameLanguages[0] ?? "not sure yet"), own.gameLanguages),
      ],
      ["Also comes in", list(a.gameLanguages?.slice(1), "no other language yet")],
      [
        "Words players see",
        "keep them all in one language file from the first day, never mixed into the code",
      ],
    ]);
    // i18n-exempt: a page the studio reads, written in English
    pages["concept.md"] = page(`${line(journey.name)}: concept`, [
      ["The idea, in their words", line(a.pitch)],
      ["Kind of game", both(a.genre && GENRE[a.genre], own.genre)],
      ["Space", both(a.look && LOOK[a.look], own.look)],
      ["The player should feel", both(list(a.feelings, "no special feeling picked"), own.feelings)],
      [
        "It needs",
        both(
          list(
            a.features?.map((f) => FEATURE[f]),
            "nothing special",
          ),
          own.features,
        ),
      ],
      ["When the player fails", line(a.retry)],
      ...answered("Must always stay true", line(a.promises)),
      ["Size", both(a.size && SIZE[a.size], own.size)],
      ...answered(
        "Weakest device it must run on",
        both(a.weakest && DEVICE[a.weakest], own.weakest),
      ),
      ...answered("Moving at once, at most", both(a.busiest && CROWD[a.busiest], own.busiest)),
      [
        "Pictures and files to look at",
        list(
          journey.pictures.map(
            (p) =>
              `art/${p.file} (${p.mine ? "the person's own work" : "not theirs: a reference only, never ship or copy it"})`,
          ),
          "none added",
        ),
      ],
      ["Core game loop", PLAYED[a.roughGame ?? "not_yet"]],
      ["Plan for the whole game", a.gamePlan === "yes" ? "ready" : "not ready yet"],
      ["Round", `${journey.round}; each round builds one finished part, then shows it`],
      ["This round's part", a.gamePart === "yes" ? "ready to show" : "not ready yet"],
      ["This round's demo", PLAYED[a.demoGame ?? "not_yet"]],
      ["What people did in the last demo", line(a.demoNotes)],
    ]);
  }
  if (due("look.md", "plan", a.style ?? own.style))
    // i18n-exempt: a page the studio reads, written in English
    pages["look.md"] = page(`${line(journey.name)}: look`, [
      ["Style", both(a.style && STYLE[a.style], own.style)],
      ["Colors", both(a.palette && PALETTE[a.palette], own.palette)],
      ["Who makes the final art", both(a.artist && ARTIST[a.artist], own.artist)],
    ]);
  if (due("engine.md", "prototype", a.engine))
    // i18n-exempt: a page the studio reads, written in English
    pages["engine.md"] = page(`${line(journey.name)}: engine`, [
      ["Engine", a.engine && line(engineName(a.engine))],
      [
        "On this computer",
        a.engine?.kind === "none"
          ? "nothing to install"
          : a.engineReady
            ? "yes, version not checked"
            : "not yet",
      ],
      ["Way of working", both(a.work && WORK[a.work], own.work)],
      ["Language they know", both(a.language === "none" ? "none" : a.language, own.language)],
      ["Create, run, test, take pictures, measure speed, export", "untested"],
    ]);
  if (due("release.md", "polish", a.comfort ?? own.comfort))
    // i18n-exempt: a page the studio reads, written in English
    pages["release.md"] = page(`${line(journey.name)}: release`, [
      [
        "Build in, to help more people play",
        both(
          list(
            a.comfort?.map((id) => COMFORT[id]),
            "nothing extra",
          ),
          own.comfort,
        ),
      ],
      ["The whole game plays well", WHOLE[a.wholeGame ?? "not_yet"]],
      [
        "Where people get it",
        both(
          list(
            a.stores?.map((id) => STORE[id]),
            "not decided yet",
          ),
          own.stores,
        ),
      ],
      [
        "The person says these are ready",
        list(
          a.safe?.map((id) => SAFETY[id]),
          "none yet",
        ),
      ],
      ...answered(
        "Steps the person did in each store",
        // A store that was put aside keeps its ticks, but is no news to a helper.
        GUIDED_STORES.filter((store) => a.stores?.includes(store))
          .flatMap((store) => {
            const done = journey.storeSteps[store]?.length ?? 0;
            return done ? [`${STORE[store]} ${done} of ${STORE_GUIDES[store].steps.length}`] : [];
          })
          .join(", ") || undefined,
      ),
      ["Released", a.released === "yes" ? "yes" : "not yet"],
      ["Who publishes", "the person, always; never publish, post or send anything for them"],
    ]);
  return pages;
}
