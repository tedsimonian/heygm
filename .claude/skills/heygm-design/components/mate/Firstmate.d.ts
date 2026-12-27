/**
 * @startingPoint section="Character" subtitle="The GM's console; its pixel face says its state" viewport="700x320"
 */
export interface FirstmateProps {
  /** What the face on the console's screen shows. The console itself never moves for a state. "thinking" is a legacy alias of working. */
  state?: "idle" | "listening" | "working" | "thinking";
  /** Size in px. Null state ≈ 280–320; docked ≈ 56–72. */
  size?: number;
  style?: React.CSSProperties;
}
