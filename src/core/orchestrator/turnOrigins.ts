import { anythingElseOf } from "@shared/cards";
import { declaredChoice } from "../storage/cardRowEnding";
import type { CardResolution } from "../storage/cardStore";
import type { InboxRow } from "../storage/inboxStore";
import { type AutomationOrigin, runSelector, type SavedOrigin } from "../tasks/taskOrigin";
import type { TurnOrigin } from "./askCapture";

/**
 * The origin one served wake offers the work a turn files or starts:
 * an automation run names its automation as it was named when
 * it ran; the person's click on a GM card, or the choice that
 * closed an answer task, names the card, the button's words and what they
 * wrote with it; a helper's report names its task, and the person's words
 * it passes on with when he typed them; a reviewer's verdict or
 * a response a helper was asked for names the task that sent it, or the
 * run an automation leads that task to. A script's click is not
 * the person's; any other typed wake about a task offers the automation
 * run that task leads back to, and none when it leads to none or tells of
 * the person's own Start. An automation run is named by its rule's id, and
 * by that id and its number (`runSelector`), which tells two runs of one
 * rule apart.
 */
export function turnOriginOf(
  row: InboxRow,
  keyOf: (taskId: string) => string | undefined,
  /** The automation a task leads back to with no words of the person's (`TaskCapture.automationLead`). */
  leadOf: (taskId: string) => AutomationOrigin | undefined = () => undefined,
): TurnOrigin | undefined {
  const facts = row.facts;
  switch (facts?.kind) {
    case "scheduled": {
      if (!facts.rule) return undefined;
      const origin: AutomationOrigin = {
        kind: "automation",
        ruleId: facts.rule.id,
        ...(facts.rule.name ? { name: facts.rule.name } : {}),
        ...(facts.run !== undefined ? { run: facts.run } : {}),
      };
      return { origin, refs: runRefs(origin) };
    }
    case "card-choice": {
      if (facts.to !== "gm" || facts.source === "frame") return undefined;
      const written = anythingElseOf(facts.choice.answers);
      const files = facts.choice.carried?.keptFiles;
      return {
        origin: {
          kind: "chose",
          cardId: facts.card.id ?? "",
          card: facts.card.title,
          choice: facts.choice.label,
          ...(written ? { written } : {}),
          ...(files?.length ? { keptFiles: files } : {}),
        },
        refs: facts.card.id ? [facts.card.id] : [],
      };
    }
    case "answer-closed": {
      const { card, choice } = facts.handoff;
      const files = facts.carried?.keptFiles;
      return {
        origin: {
          kind: "chose",
          cardId: card.id,
          card: card.title,
          choice: choice.label,
          ...(files?.length ? { keptFiles: files } : {}),
        },
        refs: [card.id],
      };
    }
    case "report": {
      const key = keyOf(facts.task.id);
      return {
        origin: {
          kind: "report",
          taskId: facts.task.id,
          ...(facts.personWords ? { words: facts.personWords } : {}),
        },
        refs: [facts.task.id, ...(key ? [key] : [])],
      };
    }
    case "review-verdict":
    case "review-unstated":
    case "review-orphan":
      return reporterOrigin(facts.task.id, keyOf, leadOf);
    case "requested-response":
      return reporterOrigin(facts.contributorTask, keyOf, leadOf);
    default: {
      // A notice about a task an automation leads to offers that automation's
      // run, so work filed while serving it stays the studio's (an earlier task part
      // 1); one about the person's own Start is theirs and offers none.
      const people =
        facts?.kind === "person-start" || (facts && "by" in facts && facts.by === "person");
      const lead = facts && row.ref && !people ? leadOf(row.ref) : undefined;
      if (!lead || !row.ref) return undefined;
      const key = keyOf(row.ref);
      return { origin: lead, refs: [row.ref, ...(key ? [key] : []), ...runRefs(lead)] };
    }
  }
}

/**
 * A helper's word that is not a typed report - a reviewer's verdict, a
 * reviewer's report that states none, a response the GM asked for -
 * names the task that sent it by id and key, as a typed report does, so
 * `origin` takes the reporting task (#2108). Where an automation leads to
 * that task, it offers that run, as a notice about the task does, so work
 * filed while serving it keeps the run.
 */
function reporterOrigin(
  taskId: string,
  keyOf: (taskId: string) => string | undefined,
  leadOf: (taskId: string) => AutomationOrigin | undefined,
): TurnOrigin {
  const key = keyOf(taskId);
  const refs = [taskId, ...(key ? [key] : [])];
  const lead = leadOf(taskId);
  if (lead) return { origin: lead, refs: [...refs, ...runRefs(lead)] };
  return { origin: { kind: "report", taskId }, refs };
}

function runRefs(run: AutomationOrigin): string[] {
  const exact = runSelector(run);
  return exact === run.ruleId ? [run.ruleId] : [run.ruleId, exact];
}

/**
 * The person's choice a resolved card records, as the origin work filed
 * from it keeps (docs/card-authoring.md, "The You asked line"): the card, the
 * button's words and what they wrote with it. A dismissal, a declining
 * choice, an agent's or the app's own choice under Decision cards, and any
 * other ending whatever its spelling, is no choice of the person's and
 * gives none (`declaredChoice`).
 */
export function choiceOrigin(resolution: CardResolution | undefined): SavedOrigin | undefined {
  if (!resolution) return undefined;
  const actions = resolution.offer?.actions ?? resolution.card.actions;
  const chosen = declaredChoice(resolution.ending, actions);
  const action = actions.find((entry) => entry.id === chosen);
  if (!action || action.declines) return undefined;
  const written = anythingElseOf(resolution.answers);
  const files = resolution.carried?.keptFiles;
  return {
    kind: "chose",
    cardId: resolution.card.id,
    card: resolution.card.title,
    choice: action.label,
    ...(written ? { written } : {}),
    ...(files?.length ? { keptFiles: files } : {}),
  };
}
