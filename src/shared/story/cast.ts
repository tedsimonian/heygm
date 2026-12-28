import type { StoryCast, StoryCastRule } from "./types";

/** One made-up person: a name, and the choice picked for each part. */
export type Stranger = { name: string; picks: Record<string, string> };

/** How often one stranger is picked again before the rules count as impossible together. */
const TRIES = 500;

const has = (stranger: Stranger, choiceId: string) =>
  Object.values(stranger.picks).includes(choiceId);

function keeps(rule: StoryCastRule, one: Stranger, others: readonly Stranger[]): boolean {
  if (!rule.on || !has(one, rule.a)) return true;
  if (rule.kind === "once") return !others.some((other) => has(other, rule.a));
  return has(one, rule.b) === (rule.kind === "with");
}

function weighted<T extends { often: number }>(
  choices: readonly T[],
  random: () => number,
): T | undefined {
  const total = choices.reduce((sum, { often }) => sum + often, 0);
  let left = random() * total;
  for (const choice of choices) {
    left -= choice.often;
    if (choice.often > 0 && left < 0) return choice;
  }
  return undefined;
}

/**
 * Strangers made from a cast's parts, by the rules, with no AI
 * (docs/story.md, "Made-up people"). `beside` are the ones already there,
 * whom "only one" counts too. Fewer than `count` come back when the rules
 * leave nobody to make.
 */
export function makeStrangers(
  cast: StoryCast,
  count: number,
  beside: readonly Stranger[] = [],
  random: () => number = Math.random,
): Stranger[] {
  const made: Stranger[] = [];
  // With nothing to pick there is nobody to make, only a name.
  if (!cast.parts.some(({ choices }) => choices.some(({ often }) => often > 0))) return made;
  // A rule about a choice that was taken out says nothing any more.
  const held = new Set(cast.parts.flatMap(({ choices }) => choices.map(({ id }) => id)));
  const rules = cast.rules.filter(
    ({ kind, a, b }) => held.has(a) && (kind === "once" || held.has(b)),
  );
  for (let i = 0; i < count; i++) {
    const others = [...beside, ...made];
    const free = cast.names.filter((name) => !others.some((other) => other.name === name));
    const names = free.length ? free : cast.names;
    const name = names[Math.floor(random() * names.length)] ?? "";
    for (let tried = 0; tried < TRIES; tried++) {
      const picks: Record<string, string> = {};
      for (const { id, choices } of cast.parts) {
        const pick = weighted(choices, random);
        if (pick) picks[id] = pick.id;
      }
      const one = { name, picks };
      if (!rules.every((rule) => keeps(rule, one, others))) continue;
      made.push(one);
      break;
    }
  }
  return made;
}

/** The words of each choice a stranger got, in the order of the parts. */
export function strangerParts(cast: StoryCast, { picks }: Stranger): string[] {
  return cast.parts.flatMap(({ id, choices }) => {
    const text = choices.find((choice) => choice.id === picks[id])?.text.trim();
    return text ? [text] : [];
  });
}

/** A stranger in the person's own sentence, each part's name in braces filled in; without one, their parts. */
export function tellStranger(cast: StoryCast, stranger: Stranger): string {
  const texts = new Map(
    cast.parts.map(({ id, name, choices }) => [
      name.trim().toLowerCase(),
      choices.find((choice) => choice.id === stranger.picks[id])?.text ?? "",
    ]),
  );
  if (cast.say.trim() === "") return strangerParts(cast, stranger).join(", ");
  return cast.say.replace(
    /\{([^{}]*)\}/g,
    (whole, name: string) => texts.get(name.trim().toLowerCase()) ?? whole,
  );
}

/** How often a choice comes, as a whole number in a hundred. */
export function inHundred(choices: readonly { often: number }[], often: number): number {
  const total = choices.reduce((sum, choice) => sum + choice.often, 0);
  return total === 0 ? 0 : Math.round((often / total) * 100);
}
