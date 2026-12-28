import { z } from "zod";

/** The four families the areas stand under on the home stage: headings only, no work is filed to one. */
export const WORK_FAMILIES = ["design", "sound", "art", "build"] as const;
export type WorkFamily = (typeof WORK_FAMILIES)[number];

/**
 * The areas of a game's work, in the order the home stage stands them
 * (docs/crew-stage.md, "The cartridge table"), each with its family and the
 * words that tell the GM which work belongs there. This list is their one
 * owner: the tools the GM files work with and the home stage both read it.
 */
// i18n-exempt: read by the first mate in its tools; the home stage names the areas from the catalog
export const WORK_AREAS = {
  design: { family: "design", holds: "rules, goals, balance, rewards" },
  story: { family: "design", holds: "plot, characters, dialogue" },
  levels: { family: "design", holds: "level layouts, world design, missions" },
  ui: { family: "design", holds: "menus, health bars, controls help" },
  sound: { family: "sound", holds: "music, sound effects, voices" },
  art: { family: "art", holds: "characters, places, lighting, visual effects" },
  animation: { family: "art", holds: "how things move" },
  code: { family: "build", holds: "game systems, saving, online play, anything else" },
  tests: { family: "build", holds: "playtests, bug checks" },
  release: { family: "build", holds: "builds to ship, store page, translations" },
} as const satisfies Record<string, { family: WorkFamily; holds: string }>;
export type WorkArea = keyof typeof WORK_AREAS;
export const WORK_AREA_IDS = Object.keys(WORK_AREAS) as [WorkArea, ...WorkArea[]];

/** An area as a record holds it: any word, so a record from a build with other areas still reads. */
export const savedWorkAreaSchema = z.string();

/** The area a saved word names in this build, in any case. */
export function workAreaOf(saved: string | undefined): WorkArea | undefined {
  const word = saved?.toLowerCase();
  return WORK_AREA_IDS.find((area) => area === word);
}

/** What of a task says which area its work is in. */
export type AreaSource = {
  tags?: readonly { name: string }[] | undefined;
  reviewOf?: unknown;
  area?: string | undefined;
};

/**
 * The area a task's work names: the first of its tags that names one, by the
 * tag's exact word, since a tag is the person's own say. A check of another
 * task's work is a test. Other work stands at the area the GM filed it under,
 * and a task with none, or with one this build does not know, names none.
 */
export function workAreaOfTask(task: AreaSource | undefined): WorkArea | undefined {
  for (const tag of task?.tags ?? []) {
    const area = workAreaOf(tag.name);
    if (area) return area;
  }
  return task?.reviewOf ? "tests" : workAreaOf(task?.area);
}

/** What the GM reads where it names a task's area. */
// i18n-exempt: served to the first mate in English
export const WORK_AREA_RULE = `Required on every task of a game: the area most of its work belongs to, one of ${WORK_AREA_IDS.map((area) => `${area} (${WORK_AREAS[area].holds})`).join(", ")}. It only places the work on the home screen.`;
