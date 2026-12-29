/** What the judge says of one line of the vision page (docs/game-judge.md). */
export const JUDGE_VERDICTS = ["holds", "breaks", "cannot-tell"] as const;
export type JudgeVerdict = (typeof JUDGE_VERDICTS)[number];

export type JudgedLine = {
  /** The person's own line, copied from the page by the app and never by the model. */
  line: string;
  verdict: JudgeVerdict;
  /** What shows it, in the judge's words. */
  shows?: string;
};

/** What a second AI said of one version of a game, held against the person's vision page. */
export type GameJudgement = {
  /** The commit it is about; it says nothing about any other. */
  head: string;
  at: number;
  /** False when no answer came, or none that could be read. */
  answered: boolean;
  /** Only the lines the change touches; none touched is an answer too. */
  lines: JudgedLine[];
  /** The change edits the vision page itself. */
  editsVision?: true;
  /** The model that judged. */
  model?: { provider: string; id: string };
};

/** A judgement in one word, for whoever counts them. */
export type JudgeOutcome = JudgeVerdict | "no-answer";

/** One broken line outweighs the rest, and a doubt outweighs what holds. */
export function judgeOutcome(judged: Pick<GameJudgement, "answered" | "lines">): JudgeOutcome {
  if (!judged.answered) return "no-answer";
  const found = new Set(judged.lines.map(({ verdict }) => verdict));
  if (found.has("breaks")) return "breaks";
  return found.has("cannot-tell") ? "cannot-tell" : "holds";
}
