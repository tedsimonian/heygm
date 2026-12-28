import { parseFrontmatter } from "@earendil-works/pi-coding-agent";

/** A skill's own name and description, read as Pi reads them; null for one that names no description. */
export function skillWords(text: string): { name: string; description: string } | null {
  try {
    const { frontmatter } = parseFrontmatter(text);
    const description = oneLine(frontmatter.description);
    return description ? { name: oneLine(frontmatter.name), description } : null;
  } catch {
    return null;
  }
}

/** A manifest's text on one line, empty for anything else. */
export function oneLine(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}
