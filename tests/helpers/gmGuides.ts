import type { Runbooks } from "../../src/core/runbooks/runbooks";

/** The runbook ids the GM's guide index names, in the order it names them. */
export function runbookGuideNames(books: Pick<Runbooks, "gm">): string[] {
  return [...books.gm().text.matchAll(/^- ([^ ]+) \(/gm)].map((match) => match[1] ?? "");
}

/**
 * Every runbook guide the GM can read, joined in index order: what
 * its prompt carried whole before guides moved behind `gm.guide`,
 * read the way it reads them now, through the index.
 */
export function runbookGuidesRead(books: Pick<Runbooks, "gm" | "gmGuide">): string {
  return runbookGuideNames(books)
    .map((name) => books.gmGuide(name).text)
    .join("\n\n");
}
