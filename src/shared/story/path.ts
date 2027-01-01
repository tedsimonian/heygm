import { applyEffect, holds, initialState, parseCondition, parseEffect } from "./expr";
import {
  type StoryContent,
  type StoryOutline,
  type StoryState,
  type StoryValue,
  sceneOrder,
} from "./types";

/**
 * What can be true when each scene starts (docs/story.md, "The state at a
 * scene"): every path from the first scene, followed over choices and, where
 * a scene has none, on to the next scene in order.
 */

/** How many scene-and-state pairs one walk looks at; a story that loops with a counter would never end. */
const WALK_LIMIT = 5_000;

export type SceneEntry = {
  /** Every value each variable can have when the scene starts. */
  values: Record<string, StoryValue[]>;
};

export type StoryWalk = {
  scenes: Map<string, SceneEntry>;
  /** True when the walk stopped at its limit, so a scene it missed may still be reachable. */
  cut: boolean;
};

type Contents = ReadonlyMap<string, StoryContent>;

function allows(condition: string, state: StoryState): boolean {
  if (condition.trim() === "") return true;
  const parsed = parseCondition(condition);
  // A condition nobody can read stops no one; the checks report it.
  return parsed.ok ? holds(parsed.ast, state) : true;
}

function after(effects: readonly string[], state: StoryState): StoryState {
  let next = state;
  for (const effect of effects) {
    const parsed = parseEffect(effect);
    if (parsed.ok && parsed.ast.target in next) next = applyEffect(parsed.ast, next);
  }
  return next;
}

export function walkStory(outline: StoryOutline, contents: Contents): StoryWalk {
  const order = sceneOrder(outline).filter((id) => contents.get(id)?.scene);
  const scenes = new Map<string, SceneEntry>();
  const seen = new Set<string>();
  const queue: { id: string; state: StoryState }[] = [];
  let cut = false;

  const enter = (id: string, state: StoryState) => {
    const key = `${id} ${JSON.stringify(state)}`;
    if (seen.has(key)) return;
    if (seen.size >= WALK_LIMIT) {
      cut = true;
      return;
    }
    seen.add(key);
    queue.push({ id, state });
  };
  /** The first scene from `index` on whose own condition holds. */
  const continueFrom = (index: number, state: StoryState) => {
    for (const id of order.slice(index)) {
      if (!allows(contents.get(id)?.scene?.condition ?? "", state)) continue;
      enter(id, state);
      return;
    }
  };

  continueFrom(0, initialState(outline.variables));
  for (let step = queue.shift(); step; step = queue.shift()) {
    const { id, state } = step;
    const scene = contents.get(id)?.scene;
    if (!scene) continue;
    const entry = scenes.get(id) ?? { values: {} };
    scenes.set(id, entry);
    for (const [name, value] of Object.entries(state)) {
      const values = entry.values[name] ?? [];
      entry.values[name] = values;
      if (!values.includes(value)) values.push(value);
    }
    const left = after(scene.effects, state);
    const open = scene.choices.filter((choice) => allows(choice.condition, left));
    for (const choice of open) {
      if (contents.get(choice.to)?.scene) enter(choice.to, after(choice.effects, left));
    }
    const at = order.indexOf(id);
    if (scene.choices.length === 0 && at >= 0) continueFrom(at + 1, left);
  }
  return { scenes, cut };
}
