export interface KeyCapProps {
  /** A key or keys as a hint writes them: "⌥", "I", "Ctrl+Shift+L". Each is drawn as its own key. */
  children?: React.ReactNode;
  size?: "sm" | "md";
  /** The one key pressed and waiting: accent fill and border. */
  lit?: boolean;
}
