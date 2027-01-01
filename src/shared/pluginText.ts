/**
 * What a person types or pastes to add a plugin (docs/runbooks.md, "Adding
 * and removing"), read as one of the installer's sources. Only the shape of
 * the text is read, never what they meant: anything else is null, and the
 * box says what it takes.
 */
export type TypedSource = { source: "path" | "git" | "npm"; spec: string };

export const PLUGIN_TEXT_MAX = 2048;

export function typedSource(typed: string): TypedSource | null {
  const text = typed.trim().replace(/^(["'])(.*)\1$/, "$2");
  if (!text || text.length > PLUGIN_TEXT_MAX) return null;
  if (/^(?:~?[\\/]|~$|[A-Za-z]:[\\/])/.test(text)) return { source: "path", spec: text };
  if (/^npm:/i.test(text)) {
    const name = text.slice(4).trim();
    return name && !/\s/.test(name) ? { source: "npm", spec: name } : null;
  }
  if (/\s/.test(text)) return null;
  if (/^(?:https|ssh|git\+ssh|file):\/\//i.test(text) || /^[\w.-]+@[\w.-]+:/.test(text))
    return { source: "git", spec: text };
  // As people write a GitHub repository: owner/name, or github.com/owner/name.
  const github =
    /^(?:(?:www\.)?github\.com\/)?([\w.-]+\/[\w.-]+(?:\/(?:tree|blob)\/.+)?(?:#.+)?)$/i;
  const short = github.exec(text)?.[1];
  return short ? { source: "git", spec: `https://github.com/${short}` } : null;
}

export type GitSpec = { address: string; ref: string; folder?: string };

/**
 * A git add's address, version and folder. The page of a folder on GitHub,
 * as copied from the browser (`…/tree/main/skills/one`, or the page of a
 * file in it), names all three; the version there is one word, so a branch
 * with a slash in its name is given as `address#branch` instead.
 */
export function readGitSpec(spec: string): GitSpec {
  const text = spec.trim();
  const page =
    /^(https:\/\/(?:www\.)?github\.com\/[^/#?]+\/[^/#?]+)\/(tree|blob)\/([^/#?]+)(?:\/([^#?]*))?/i.exec(
      text,
    );
  if (page) {
    const [, address = "", kind, ref = "", rest = ""] = page;
    const parts = rest.split("/").filter(Boolean).map(decoded);
    if (kind?.toLowerCase() === "blob") parts.pop();
    return { address, ref: decoded(ref), ...(parts.length ? { folder: parts.join("/") } : {}) };
  }
  const hash = text.lastIndexOf("#");
  return hash > 0
    ? { address: text.slice(0, hash), ref: text.slice(hash + 1) }
    : { address: text, ref: "" };
}

function decoded(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}
