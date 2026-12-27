/** A page of the game's memory changed under a helper that works on it (docs/game-memory.md). */
export type GameMemoryChangedFacts = {
  kind: "game-memory-changed";
  area: string;
  /** The key of the task that wrote the change. */
  by: string;
  /** One line for each change. */
  lines: string[];
};

export function renderGameMemoryChanged(facts: GameMemoryChangedFacts): string {
  // i18n-exempt: a wake served to the crewmate, never shown to a person
  return `The game's memory changed under "${facts.area}", which your work touches (written by ${facts.by}):\n${facts.lines.map((line) => `- ${line}`).join("\n")}\nThis is the newest word: keep your work in line with it. If nothing you do is affected, carry on.`;
}
