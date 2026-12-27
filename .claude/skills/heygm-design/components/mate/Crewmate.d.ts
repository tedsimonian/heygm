export interface CrewmateProps {
  /** working = a play mark in the working color; idle = two rest bars in the quiet accent. Drawn as a still game cartridge. */
  status?: "working" | "idle";
  /** Size in px. Default 28. Crewmates stay small — never a focal point. */
  size?: number;
  style?: React.CSSProperties;
}
