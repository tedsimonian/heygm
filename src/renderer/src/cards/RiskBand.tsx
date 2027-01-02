import * as m from "@shared/i18n/messages.generated";
import { RISK_LABELS, type RiskAssessment, type RiskDimension, riskStep } from "@shared/risk";
import "./riskBand.css";

/** What a person can lose first, then what only makes a mistake likelier. */
const WORST_FIRST: readonly RiskDimension[] = [
  "undo",
  "sensitivity",
  "blast",
  "behavior",
  "evidence",
  "deps",
  "novelty",
];
/** A middle rating warns only where the person can lose something: new code, tests or a second area alone would mark every change as risky. */
const WARNS_AT_MEDIUM: ReadonlySet<RiskDimension> = new Set(["undo", "sensitivity"]);
/** The most reasons a band says; the rest stand in Advanced information. */
const REASONS = 2;

export type RiskReading = { level: "medium" | "high"; reasons: string[] };

/** A small change that went to a plain AI carries one same line everywhere (`plainWork.ts`): nobody rated it. */
const nobodyRated = ({ declared }: RiskAssessment) =>
  declared.undo.why !== "" && WORST_FIRST.every((name) => declared[name].why === declared.undo.why);

/** How a change's ratings read on its card, or null where nothing on it needs a warning. */
export function riskReading(risk: RiskAssessment): RiskReading | null {
  if (nobodyRated(risk)) return null;
  const rated = (level: "medium" | "high") =>
    WORST_FIRST.filter(
      (dimension) =>
        risk.declared[dimension].level === level &&
        (level === "high" || WARNS_AT_MEDIUM.has(dimension)),
    );
  const high = rated("high");
  const level = high.length > 0 ? "high" : "medium";
  const shown = high.length > 0 ? high : rated("medium");
  if (shown.length === 0) return null;
  return {
    level,
    reasons: shown.slice(0, REASONS).map((dimension) => {
      const { why } = risk.declared[dimension];
      return why || RISK_LABELS[dimension].levels[level];
    }),
  };
}

/**
 * The warning over a risky change: a sign, a word, a meter and what can go
 * wrong, so it never reads like any other job and never leans on its color
 * alone (docs/advanced-information.md, "A risky change"). `canReview`: the card has a button that lets a second
 * helper look, so the warning tells the person to use it.
 */
export function RiskBand({ risk, canReview }: { risk: RiskAssessment; canReview: boolean }) {
  const reading = riskReading(risk);
  if (!reading) return null;
  const { level, reasons } = reading;
  return (
    <div className="gm-risk-band" data-risk-band={level}>
      <div className="sign">
        <svg viewBox="0 0 22 20" aria-hidden="true">
          <path d="M9 0h4v2h2v4h2v4h2v4h2v6H1v-6h2v-4h2V6h2V2h2z" />
          <path className="mark" d="M9.500 6h3v6h-3zM9.500 14h3v3h-3z" />
        </svg>
        <strong>{level === "high" ? m.cardRiskHigh() : m.cardRiskMedium()}</strong>
        <span className="gm-risk-steps" aria-hidden="true">
          {[1, 2, 3].map((step) => (
            <i key={step} data-on={step <= riskStep(level) ? "" : undefined} />
          ))}
        </span>
      </div>
      <div className="wrong">
        <span>{m.cardRiskIfWrong()}</span>
        <ul>
          {reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
        {canReview && <p>{m.cardRiskSecondLook()}</p>}
      </div>
    </div>
  );
}
