import {
  checkCondition,
  checkEffect,
  type ExprProblem,
  parseCondition,
  parseEffect,
  variablesRead,
} from "./expr";
import { findMentions, nameIndex } from "./mentions";
import { walkStory } from "./path";
import {
  pageText,
  type StoryContent,
  type StoryOutline,
  type StoryVariable,
  sceneOrder,
} from "./types";

/**
 * What the app can find wrong in a story without asking any AI
 * (docs/story.md, "Problems the app finds by itself").
 */
export type StoryProblem = { pageId?: string } & (
  | { code: "misspelled"; word: string; name: string }
  | { code: "two-names"; name: string; other: string }
  | { code: "link-gone" }
  | { code: "choice-open"; choice: string }
  | { code: "unreachable" }
  | { code: "secret-open" }
  | { code: "unreadable"; expression: string }
  | { code: "mismatch"; expression: string }
  | { code: "unknown-name"; expression: string; name: string }
  | { code: "never-changes"; name: string }
  | { code: "never-used"; name: string }
);

export type CheckedPage = { id: string; content: StoryContent };

export function storyProblems(
  outline: StoryOutline,
  pages: readonly CheckedPage[],
): StoryProblem[] {
  const contents = new Map(pages.map((page) => [page.id, page.content]));
  const problems: StoryProblem[] = [...nameProblems(pages)];
  const { variables } = outline;
  const read = new Set<string>();
  /** What only lines wait for, such as rain: the game itself changes it, never a scene. */
  const awaited = new Set<string>();
  const told = new Set(pages.flatMap(({ content }) => content.clues.map(({ tells }) => tells)));
  const written = new Set<string>();

  for (const { id, content } of pages) {
    if (content.links.some((link) => !contents.has(link.to)))
      problems.push({ pageId: id, code: "link-gone" });
    // A secret the player pieces together needs no scene that says it.
    if (content.kind === "secret" && !told.has(id) && !contents.get(content.revealedIn)?.scene)
      problems.push({ pageId: id, code: "secret-open" });
    for (const condition of new Set(content.lines.flatMap(({ when }) => when)))
      problems.push(...conditionProblems(id, condition, variables, awaited));
    const { scene } = content;
    if (!scene) continue;
    for (const condition of [scene.condition, ...scene.choices.map((c) => c.condition)])
      problems.push(...conditionProblems(id, condition, variables, read));
    for (const effect of [...scene.effects, ...scene.choices.flatMap((c) => c.effects)])
      problems.push(...effectProblems(id, effect, variables, read, written));
    for (const choice of scene.choices) {
      if (!contents.get(choice.to)?.scene)
        problems.push({ pageId: id, code: "choice-open", choice: choice.label });
    }
  }

  const walk = walkStory(outline, contents);
  if (!walk.cut) {
    for (const id of new Set(sceneOrder(outline))) {
      if (contents.get(id)?.scene && !walk.scenes.has(id))
        problems.push({ pageId: id, code: "unreachable" });
    }
  }
  for (const { id: name } of variables) {
    if (!read.has(name) && !awaited.has(name)) problems.push({ code: "never-used", name });
    else if (read.has(name) && !written.has(name) && !awaited.has(name))
      problems.push({ code: "never-changes", name });
  }
  return problems;
}

function nameProblems(pages: readonly CheckedPage[]): StoryProblem[] {
  const index = nameIndex(pages);
  const problems: StoryProblem[] = [];
  const titles = new Map(pages.map((page) => [page.id, page.content.title]));
  const owners = new Map<string, string>();
  for (const { id, content } of pages) {
    const name = content.title.trim().toLowerCase();
    const other = owners.get(name);
    if (other !== undefined)
      problems.push({ pageId: id, code: "two-names", name: content.title, other });
    else owners.set(name, content.title);
    const said = new Set<string>();
    for (const mention of findMentions(pageText(content), index, id)) {
      const near = mention.pageIds[0];
      if (mention.sure || near === undefined || said.has(mention.quote)) continue;
      said.add(mention.quote);
      problems.push({
        pageId: id,
        code: "misspelled",
        word: mention.quote,
        name: titles.get(near) ?? "",
      });
    }
  }
  return problems;
}

function asProblem(pageId: string, expression: string, problem: ExprProblem): StoryProblem {
  return problem.code === "unknown"
    ? { pageId, code: "unknown-name", expression, name: problem.name }
    : { pageId, code: "mismatch", expression };
}

function conditionProblems(
  pageId: string,
  expression: string,
  variables: readonly StoryVariable[],
  read: Set<string>,
): StoryProblem[] {
  if (expression.trim() === "") return [];
  const parsed = parseCondition(expression);
  if (!parsed.ok) return [{ pageId, code: "unreadable", expression }];
  variablesRead(parsed.ast, variables, read);
  return checkCondition(parsed.ast, variables).map((p) => asProblem(pageId, expression, p));
}

function effectProblems(
  pageId: string,
  expression: string,
  variables: readonly StoryVariable[],
  read: Set<string>,
  written: Set<string>,
): StoryProblem[] {
  if (expression.trim() === "") return [];
  const parsed = parseEffect(expression);
  if (!parsed.ok) return [{ pageId, code: "unreadable", expression }];
  variablesRead(parsed.ast.value, variables, read);
  written.add(parsed.ast.target);
  return checkEffect(parsed.ast, variables).map((p) => asProblem(pageId, expression, p));
}
