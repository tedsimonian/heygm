/** What the person changed on one of their game's editors (docs/game-editors.md, "Who hears of a change"). */
export type EditorChangedFacts = {
  kind: "editor-changed";
  /** The editor's title. */
  editor: string;
  /** The changed data files, by their paths in the game. */
  files: string[];
  /** One line for each change. */
  lines: string[];
  /** The commit that holds the change on the project's own branch, or null when it is only in the folder. */
  commit: string | null;
};

export function renderEditorChanged(facts: EditorChangedFacts): string {
  const files = facts.files.map((file) => `\`${file}\``).join(", ");
  // i18n-exempt: a wake served to the helper, never shown to a person
  const where = facts.commit
    ? `Commit ${facts.commit} on the project's own branch holds it, in ${files}.`
    : `It is in ${files} in the project's own folder, not committed yet.`;
  // i18n-exempt: a wake served to the helper, never shown to a person
  return `The person just changed their game on its editor "${facts.editor}", while you work:\n${facts.lines.map((line) => `- ${line}`).join("\n")}\n${where} Your working copy still holds the old values. These are their decisions: if your work touches them, make the same change in your working copy and keep it. If it does not, carry on.`;
}

/** Two saves of one editor its helper has not read yet, as one notice. */
export function joinEditorChanges(
  earlier: EditorChangedFacts,
  later: EditorChangedFacts,
): EditorChangedFacts {
  return {
    ...later,
    files: [...new Set([...earlier.files, ...later.files])],
    lines: [...earlier.lines, ...later.lines],
  };
}
