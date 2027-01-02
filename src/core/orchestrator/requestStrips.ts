import type { ChangeRequestKind } from "@shared/forgeKinds";
import { formatList } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { type MergeReview, skippedRuleWords } from "@shared/mergeReview";
import type { FeedbackAskFacts, ForgeWriteAsk, IntegrationAsk, WriteAsk } from "@shared/writeAsk";
import { gitlabReleaseFileCalls } from "../forge";
import { escapeCardText } from "./cardText";

/**
 * What the host writes at the end of a card whose button sends something
 * where the project lives (design skill `ResponseCard`, "What the
 * click sends"): the author words the why, the host draws exactly what the
 * click does from its own record, so no prompt asks an agent to copy it and
 * a body cannot get it wrong. Each strip carries `data-gm-call` naming its
 * kind, its call line `data-gm-call-line` and a write's body
 * `data-gm-call-body`; the frame stylesheet gives `.gm-call` its look.
 */

/**
 * A kind whose release file goes up in more than one call names each one
 * (GitLab: the package upload, then its link on the release); any other
 * kind's is the single call that was kept.
 */
const RELEASE_FILE_CALLS: Record<
  ChangeRequestKind,
  ((path: string, file: string) => { put: string; link: string } | undefined) | undefined
> = {
  github: undefined,
  gitlab: gitlabReleaseFileCalls,
  bitbucket: undefined,
};

/** What the person's yes on the marked action is kept as, drawn by the host after the lint. */
export function allowsStrip(label: string, covers: string): string {
  return [
    '<section class="gm-call" data-gm-call="allows">',
    `<div class="gm-call-k">${escapeCardText(label)} is kept as your yes to</div>`,
    `<div class="gm-call-line" data-gm-call-line>${escapeCardText(covers.trim())}</div>`,
    '<p class="gm-muted">It holds for the rest of this task, its review, a retry on a stronger model and any task that takes over its work. Tell the GM to take it back.</p>',
    "</section>",
  ].join("");
}

/**
 * A yes that lets one call the action gate stopped run once
 * (docs/action-gate.md, "The person's yes"): the tool and its input exactly
 * as the gate stopped it, from the task's own record, never the helper's
 * words for it.
 */
export function gateStrip(label: string, call: { tool: string; input: string }): string {
  let input = call.input;
  try {
    input = JSON.stringify(JSON.parse(input), null, 2);
  } catch {
    // An input that is not JSON, kept as its runtime's own text, is shown as it was kept.
  }
  return [
    '<section class="gm-call" data-gm-call="gate">',
    `<div class="gm-call-k">${escapeCardText(m.cardGateStripHeading({ label }))}</div>`,
    `<div class="gm-call-line" data-gm-call-line>${escapeCardText(call.tool)}</div>`,
    `<pre data-gm-call-body>${escapeCardText(input)}</pre>`,
    `<p class="gm-muted">${escapeCardText(m.cardGateStripNote())}</p>`,
    "</section>",
  ].join("");
}

/**
 * A merge past the branch rules: the version, the method, every rule it
 * skips, every failed check, and the rule sets the sign-in is exempt from,
 * whose rules it never skips because GitHub applies none of them to it.
 */
export function skipRulesStrip(review: MergeReview, place: string): string {
  const skips = review.skips ?? { rules: [], failedChecks: [] };
  const exempt = skips.exempt ?? [];
  const rows = [
    ...skips.rules.map(
      (rule) =>
        `<li data-gm-skip="rule">${escapeCardText(skippedRuleWords(rule))} <span class="gm-muted">· ${escapeCardText(m.cardSkipStripRuleSet({ name: rule.ruleset }))}</span></li>`,
    ),
    ...skips.failedChecks.map(
      (name) =>
        `<li data-gm-skip="check">${escapeCardText(m.cardSkipStripFailedCheck())} <span class="gm-mono">${escapeCardText(name)}</span></li>`,
    ),
  ];
  const notes = [
    ...(skips.rules.length ? [m.cardSkipStripMaySkip({ place })] : []),
    ...(exempt.length
      ? [m.cardSkipStripExempt({ place, names: formatList(exempt), count: exempt.length })]
      : []),
    m.cardSkipStripNothingBefore(),
  ];
  return [
    '<div class="gm-call" data-gm-call="merge">',
    `<div class="gm-call-k">${escapeCardText(m.cardSkipStripHeading({ place }))}</div>`,
    `<div class="gm-call-line" data-gm-call-line>${escapeCardText(m.cardSkipStripCallLine({ change: `#${review.number}`, version: review.headSha.slice(0, 7) }))}</div>`,
    rows.length ? `<ul>${rows.join("")}</ul>` : "",
    `<p class="gm-muted">${escapeCardText(notes.join(" "))}</p>`,
    "</div>",
  ].join("");
}

/**
 * A write a helper asked to send: where it goes, the exact method and
 * path, and its JSON body as it was kept, shown whole and scrolled inside.
 */
export function writeAskStrip(ask: WriteAsk): string {
  if (ask.kind === "integration") return integrationAskStrip(ask);
  if (ask.kind === "web")
    return [
      '<div class="gm-call" data-gm-call="write">',
      `<div class="gm-call-k">Your click opens this page on ${escapeCardText(ask.place)} once, signed out</div>`,
      `<div class="gm-call-line" data-gm-call-line>${escapeCardText(`GET ${ask.url}`)}</div>`,
      "</div>",
    ].join("");
  // A Build row is drawn only on its approval card, which no helper card repeats.
  if (ask.kind === "build") return "";
  if (ask.feedback) return feedbackAskStrip(ask, ask.feedback);
  let body = ask.body;
  if (body !== undefined) {
    try {
      body = JSON.stringify(JSON.parse(body), null, 2);
    } catch {
      // Kept as the helper gave it; the gateway only keeps JSON text.
    }
  }
  const through = ask.via === "account" ? "It goes through your github.com sign-in." : "";
  const file =
    ask.file !== undefined
      ? `<p>A file from this task's working copy. It is read only when you click.</p><pre data-gm-call-body>${escapeCardText(ask.file)}</pre>`
      : "";
  const fileCalls = RELEASE_FILE_CALLS[ask.kind];
  const calls = fileCalls && ask.file !== undefined ? fileCalls(ask.path, ask.file) : undefined;
  const steps = calls ? [`PUT ${calls.put}`, `POST ${calls.link}`] : undefined;
  const callLine = (steps ?? [`${ask.method} ${ask.path}`])
    .map((step) => `<div class="gm-call-line" data-gm-call-line>${escapeCardText(step)}</div>`)
    .join("");
  return [
    '<div class="gm-call" data-gm-call="write">',
    `<div class="gm-call-k">Your click sends this to ${escapeCardText(ask.place)}, once</div>`,
    callLine,
    body !== undefined ? `<pre data-gm-call-body>${escapeCardText(body)}</pre>` : file,
    `<p class="gm-muted">Nothing is sent before your click.${through ? ` ${through}` : ""}</p>`,
    "</div>",
  ].join("");
}

/**
 * A /feedback report's issue or comment (docs/feedback.md, "The review
 * card"): the exact title and body as readable text, where it is published
 * and under which account, and the call line beneath them.
 */
function feedbackAskStrip(ask: ForgeWriteAsk, feedback: FeedbackAskFacts): string {
  let text = ask.body ?? "";
  try {
    const parsed = JSON.parse(text) as { body?: unknown };
    if (typeof parsed.body === "string") text = parsed.body;
  } catch {
    // Kept as the draft built it; shown as it is.
  }
  const where =
    feedback.commentOn !== undefined
      ? m.feedbackStripComment({ number: String(feedback.commentOn) })
      : feedback.kind === "bug"
        ? m.feedbackStripBug()
        : m.feedbackStripIdea();
  const account = feedback.login
    ? m.feedbackStripAccount({ login: feedback.login })
    : m.feedbackStripNoAccount();
  return [
    '<div class="gm-call" data-gm-call="write" data-gm-call-feedback>',
    `<div class="gm-call-k">${escapeCardText(m.feedbackStripHeading({ place: ask.place }))}</div>`,
    `<p>${escapeCardText(where)}</p>`,
    feedback.commentOn === undefined
      ? `<p data-gm-call-title><strong>${escapeCardText(feedback.title)}</strong></p>`
      : "",
    `<pre data-gm-call-body>${escapeCardText(text)}</pre>`,
    `<div class="gm-call-line" data-gm-call-line>${escapeCardText(`${ask.method} ${ask.path}`)}</div>`,
    `<p class="gm-muted">${escapeCardText(account)}</p>`,
    "</div>",
  ].join("");
}

/**
 * An integration's action a helper asked to run (docs/integrations.md,
 * "The rules"): which integration, the action, and its input as it was
 * kept, shown whole.
 */
function integrationAskStrip(ask: IntegrationAsk): string {
  let input = ask.input;
  try {
    input = JSON.stringify(JSON.parse(input), null, 2);
  } catch {
    // Kept as checked; the service only keeps JSON text.
  }
  return [
    '<div class="gm-call" data-gm-call="write">',
    `<div class="gm-call-k">Your click runs this on ${escapeCardText(ask.place)}, once</div>`,
    `<div class="gm-call-line" data-gm-call-line>${escapeCardText(ask.action)}</div>`,
    `<pre data-gm-call-body>${escapeCardText(input)}</pre>`,
    `<p class="gm-muted">Nothing runs before your click. It runs with your ${escapeCardText(ask.place)} sign-in.</p>`,
    "</div>",
  ].join("");
}
