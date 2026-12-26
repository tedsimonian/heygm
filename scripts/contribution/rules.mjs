/**
 * The contribution rules a program can check (CONTRIBUTING.md). It reads a
 * pull request only as data, through GitHub's API, and never runs its code, so
 * .github/workflows/contribution-rules.yml can run main's copy of this file on
 * a stranger's pull request. The owner's own pull requests pass: the rules
 * stand between strangers and the owner, who still reads every one.
 */
import { appendFileSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const TYPES = ["feat", "fix", "docs", "refactor", "perf", "test", "chore"];
export const ACCEPTED = "accepted";
export const MOST_LINES = 1000;
export const RUNS = 3;
export const JOBS = 3;
/** The most extra tokens or money better work may cost (scripts/bench/race/README.md, "What counts as a win"). */
export const MOST_EXTRA = 1.1;

/** The gate itself, who owns what, and the license: only the owner changes these. */
const OWNER_ONLY =
  /^(?:\.github\/|scripts\/contribution\/|(?:CONTRIBUTING|CLA|AGENTS|CLAUDE|STRATEGY)\.md$|LICENSE|NOTICE)/;
/** Files that choose what is installed, built or tested. Allowed, and named for the owner to read first. */
const READ_FIRST =
  /(?:^|\/)(?:package\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml|\.npmrc|vitest[^/]*|playwright[^/]*|biome\.json|electron-builder[^/]*|[^/]*\.config\.[cm]?[jt]s)$|^(?:patches|packaging|scripts|tests\/(?:helpers|lint))\//;
/** Words an AI reads. A change to one needs the race. */
const AI_WORDS = /(?:^|\/)SKILL\.md$|^resources\/runbooks\/|^src\/core\/prompts\/(?!.*\.test\.)|^\.claude\//;
const TEST = /\.(?:test|spec)\.tsx?$/;
const CODE = /\.(?:[cm]?[jt]sx?|css|swift|kt|go|py|sh)$/;
const NOT_COUNTED = /(?:^|\/)pnpm-lock\.yaml$|\.generated\.|^docs\/contract\.json$/;
const PROSE = /\.(?:md|mdx|txt)$|^website\//;

/** The text under a `## heading`, without the template's comments. */
export function section(body, heading) {
  const lines = (body ?? "").replace(/\r/g, "").replace(/<!--[\s\S]*?-->/g, "").split("\n");
  const start = lines.findIndex((line) => line.trim().toLowerCase() === `## ${heading}`.toLowerCase());
  if (start < 0) return "";
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^##\s/.test(line));
  return (end < 0 ? rest : rest.slice(0, end)).join("\n").trim();
}

/** What follows `label:` in a section, or "" when it is left empty. */
function answer(text, label) {
  const line = text.split("\n").find((each) => each.toLowerCase().startsWith(`${label.toLowerCase()}:`));
  return line ? line.slice(label.length + 1).trim() : "";
}

const number = (cell) => (/^\$?\d[\d,]*(?:\.\d+)?$/.test(cell) ? Number(cell.replace(/[$,]/g, "")) : Number.NaN);
const pair = (cell) => cell.split(/\s*(?:→|->)\s*/).map(number);

/** What the race table says is wrong, as sentences. Empty means the change earned its tokens. */
export function raceProblems(text) {
  const rows = text
    .split("\n")
    .filter((line) => line.trim().startsWith("|"))
    .map((line) => line.trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim()))
    .slice(2)
    .filter((cells) => cells.some(Boolean));
  if (rows.length < JOBS)
    return [`The race needs at least ${JOBS} different jobs, one row each. It has ${rows.length}.`];
  const problems = [];
  const sum = { tokens: [0, 0], cost: [0, 0], checks: [0, 0], votes: [0, 0] };
  if (new Set(rows.map(([job]) => job.toLowerCase())).size < rows.length)
    problems.push("The race names the same job twice.");
  for (const [job, runs, ...cells] of rows) {
    const [tokens, cost, checks, votes] = cells.map(pair);
    if (cells.length !== 4 || [tokens, cost, checks, votes].some((each) => each.length !== 2 || each.some(Number.isNaN))) {
      problems.push(`Race row "${job}": write each result as two numbers, before -> after.`);
      continue;
    }
    if (!(number(runs) >= RUNS)) problems.push(`Race row "${job}": run each side at least ${RUNS} times.`);
    if (tokens.some((each) => each <= 0)) problems.push(`Race row "${job}": tokens cannot be zero.`);
    if (checks[1] < checks[0]) problems.push(`Race row "${job}": the result got worse, from ${checks[0]} to ${checks[1]} checks.`);
    for (const [key, value] of Object.entries({ tokens, cost, checks, votes }))
      for (const side of [0, 1]) sum[key][side] += value[side];
  }
  if (problems.length) return problems;
  // Better means more checks passed or, when those tie, two of every three blind votes.
  const votes = sum.votes[0] + sum.votes[1];
  const better =
    sum.checks[1] > sum.checks[0] || (votes >= JOBS && sum.votes[1] * 3 >= votes * 2);
  if (sum.checks[1] === sum.checks[0] && sum.votes[0] > sum.votes[1])
    return ["The blind votes prefer the version before the change."];
  for (const key of ["tokens", "cost"]) {
    const [before, after] = sum[key];
    if (better && after > before * MOST_EXTRA)
      problems.push(`Better work may use at most 10% more ${key}. It went from ${before} to ${after}.`);
    if (!better && after > before) problems.push(`Equal work may not use more ${key}. It went from ${before} to ${after}.`);
  }
  if (!better && sum.tokens[1] >= sum.tokens[0] && !problems.length)
    problems.push("The result is equal and no tokens were saved, so nothing got better.");
  return problems;
}

/** Issue numbers the pull request closes, such as `Fixes #12`. */
export function closedIssues(body) {
  const text = section(body, "Accepted issue");
  return [...text.matchAll(/\b(?:fixes|closes|resolves)\s+#(\d+)\b/gi)].map((match) => Number(match[1]));
}

/**
 * Everything a program can say about one pull request.
 * `pull` and `files` are GitHub's own shapes; `issues` are the ones it closes.
 */
export function contributionProblems({ pull, files, issues, owner }) {
  const paths = files.map((file) => file.filename);
  const firstReads = paths.filter((path) => READ_FIRST.test(path));
  if (pull.user.login === owner) return { problems: [], firstReads, own: true };
  const problems = [];
  const body = pull.body ?? "";
  const type = /^([a-z]+)(?:\([\w./-]+\))?!?: \S/.exec(pull.title)?.[1];

  if (pull.user.type === "Bot") problems.push("A person must open the pull request and answer for it, not a bot.");
  if (!TYPES.includes(type)) problems.push(`Start the title with its kind, such as "fix(wizard): keep the picked engine". Kinds: ${TYPES.join(", ")}.`);

  if (!issues.some((issue) => !issue.pull_request && issue.state === "open" && issue.labels.some((label) => label.name === ACCEPTED)))
    problems.push(`Under "Accepted issue", write "Fixes #" and the number of an open issue the owner has labeled "${ACCEPTED}".`);

  const why = section(body, "What and why");
  if (why.length < 40) problems.push('Say what changes and why, in your own words, under "What and why".');

  const proof = section(body, "Proof");
  if (type !== "docs")
    for (const label of ["Before", "After", "How to repeat it"])
      if (!answer(proof, label)) problems.push(`Under "Proof", fill in "${label}:".`);

  const ai = section(body, "AI use");
  for (const label of ["Tools and models", "What they did"])
    if (!answer(ai, label)) problems.push(`Under "AI use", fill in "${label}:". Write "none" if you used no AI.`);

  const promises = section(body, "Promises");
  if (!/^- \[x\]/im.test(promises) || /^- \[ \]/m.test(promises)) problems.push('Tick every box under "Promises", if it is true.');

  const held = [...new Set(files.flatMap((file) => [file.filename, file.previous_filename ?? ""]))].filter((path) => OWNER_ONLY.test(path));
  if (held.length) problems.push(`Only the owner changes these files: ${held.join(", ")}.`);

  const removed = files
    .filter((file) => TEST.test(file.previous_filename ?? file.filename))
    .filter((file) => file.status === "removed" || (file.status === "renamed" && !TEST.test(file.filename)));
  if (removed.length) problems.push(`A pull request may not delete tests: ${removed.map((file) => file.previous_filename ?? file.filename).join(", ")}.`);

  const lines = files.filter((file) => !NOT_COUNTED.test(file.filename)).reduce((all, file) => all + file.changes, 0);
  if (lines > MOST_LINES) problems.push(`The change has ${lines} lines. Split it into parts of at most ${MOST_LINES}.`);

  if (type === "docs" && paths.some((path) => !PROSE.test(path) && !path.startsWith("release-notes/")))
    problems.push('A "docs" change holds only text. Use another kind for code.');
  const code = paths.some((path) => CODE.test(path) && !TEST.test(path) && !path.startsWith("website/"));
  if ((type === "fix" || type === "feat") && code && !files.some((file) => /\.test\.tsx?$/.test(file.filename) && file.status !== "removed"))
    problems.push("Add or change a test (a .test.ts file) that fails without your change and passes with it.");

  if (paths.some((path) => AI_WORDS.test(path)))
    problems.push(...raceProblems(section(body, "Race")).map((problem) => `This changes words an AI reads. ${problem}`));

  return { problems, firstReads, own: false };
}

async function main(env) {
  const { pull_request: event, repository } = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, "utf8"));
  const get = async (path) => {
    const response = await fetch(`${env.GITHUB_API_URL}/repos/${repository.full_name}/${path}`, {
      headers: { authorization: `Bearer ${env.GH_TOKEN}`, accept: "application/vnd.github+json" },
    });
    if (response.status === 404 || response.status === 410) return undefined;
    if (!response.ok) throw new Error(`GitHub answered ${response.status} for ${path}`);
    return response.json();
  };
  // Read now, not from the event, so a re-run sees the newest description and labels.
  const pull = await get(`pulls/${event.number}`);
  const files = [];
  for (let page = 1; page <= 30; page += 1) {
    const some = await get(`pulls/${event.number}/files?per_page=100&page=${page}`);
    files.push(...some);
    if (some.length < 100) break;
  }
  const issues = [];
  for (const each of closedIssues(pull.body).slice(0, 5)) {
    const issue = await get(`issues/${each}`);
    if (issue) issues.push(issue);
  }
  const { problems, firstReads, own } = contributionProblems({ pull, files, issues, owner: repository.owner.login });
  // GitHub lists at most 3,000 files of a pull request, so a larger one was not fully read.
  if (!own && pull.changed_files > files.length) problems.push("The change has too many files to check. Split it.");
  // Paths are a stranger's text: as code they stay plain, and cannot draw links or pictures.
  const plain = (text) => text.replace(/[`\r\n<>]/g, " ");
  const summary = [
    own
      ? "The owner opened this pull request, so the rules for outside contributions do not apply."
      : problems.length
        ? `## Not ready yet\n\n${problems.map((problem) => `- ${plain(problem)}`).join("\n")}\n\nThe rules are in CONTRIBUTING.md. Edit the description or push again, and this check runs again.`
        : "Every rule a program can check is met. The owner still reads the change and decides.",
    ...(firstReads.length
      ? [`### Owner: read these first\n\nThey choose what is installed, built or tested.\n\n${firstReads.map((path) => `- \`${plain(path)}\``).join("\n")}`]
      : []),
  ].join("\n\n");
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, `${summary}\n`);
  // The log would read a line that starts with :: as a command to the runner.
  console.log(summary.replace(/^::/gm, " ::"));
  return problems.length ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = await main(process.env);
