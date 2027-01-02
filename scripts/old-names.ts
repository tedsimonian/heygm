/**
 * Keeps the names of the app HeyGM started from out of this repository.
 * It reads every file git sees and names each old name it finds, with its
 * file and line. Only the files in `HISTORY` may hold one: credits, the
 * license, what was published and the list that opens older saved work. Plain Node type stripping, no install;
 * `pnpm check` runs it.
 *
 *   node scripts/old-names.ts   exits 1 naming each old name and where it is
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** What no file may say, each with what to write in its place (docs/voice/app.md, "HeyGM's words"). */
export const OLD_NAMES: readonly { pattern: RegExp; write: string }[] = [
  { pattern: /first[\s_-]?mate/gi, write: "the GM, or gm in code" },
  { pattern: /crew[\s_-]?mates?/gi, write: "a helper" },
  {
    pattern: /(?<![A-Za-z])[Cc]rew(?:s|ed)?(?![a-z])|\bCREW(?![A-Z])|(?<=[a-z])Crews?(?![a-z])/g,
    write: "the studio",
  },
  { pattern: /captain/gi, write: "the person, or person in code" },
  {
    // "co mate" is Czech for "what confuses".
    pattern: /(?<![A-Za-z]|team[\s-]|co\s)mates?(?![A-Za-z])|(?<=[a-z])Mates?(?![a-z])/g,
    write: "the GM, or a helper",
  },
  { pattern: /\bINF-\d+/g, write: "HGM- and a number in an example, or what the job did" },
  {
    pattern: /(?<![A-Za-z0-9])(?:inf|fm)[-:](?=[a-z])|(?<![A-Za-z0-9])(?:inf|fm)(?=[A-Z][a-z])/g,
    write: "gm- or gm:",
  },
  { pattern: /(?<![A-Za-z0-9])FM_(?!CELESTA\b)[A-Z]+/g, write: "GM_" },
  { pattern: /infinitary/gi, write: "HeyGM" },
  { pattern: /no[-_]mistakes/gi, write: "the Careful record, or nothing" },
];

/** Credits, the license, what was published, and this rule's own words. */
export const HISTORY =
  /^(?:LICENSE|NOTICE|CHANGELOG[^/]*|FORK\.md|release-notes\/|website\/|(?:.*\/)?licenses\/|.*\/THIRD_PARTY_LICENSES\.txt$|scripts\/old-names\.ts$|tests\/old-names\.test\.ts$|src\/shared\/olderWords\.ts$|src\/core\/orchestrator\/oldWords\.test\.ts$|src\/core\/folderMove\/olderNames(?:\.test)?\.(?:ts|json)$)/;

/** Where an older name is still read, so that work saved under it opens, and the tests of that. */
export const STILL_READ: readonly { files: RegExp; name: RegExp }[] = [
  { files: /^(?:README|docs\/(?:readme|voice)\/[\w-]+)\.md$/, name: /^infinitary$/i },
  { files: /^docs\/ui-plugins\.md$/, name: /^inf$/ },
  {
    files: /^src\/(?:shared\/runbooks|core\/projectFiles\/projectRunbooks\.git\.test)\.ts$/,
    name: /^(?:firstmate|crew)$/,
  },
  {
    files:
      /^src\/(?:shared\/(?:codeNames|cardPictures|plugins\/bridge)|core\/(?:devices\/homeLink|pi\/card(?:Images|Lint)))\.test\.ts$|^tests\/browser\/(?:past-card-frame|card-action-feedback-pending)\.test\.tsx?$/,
    name: /^inf[-:]?$/,
  },
  { files: /^scripts\/languageSites\.ts$/, name: /^fm-$/ },
];

export type Found = { file: string; line: number; name: string; write: string };

/** Every old name in one file's text, in the order it is read. */
export function oldNamesIn(file: string, text: string): Found[] {
  if (HISTORY.test(file)) return [];
  const found: Found[] = [];
  for (const [index, line] of text.split("\n").entries())
    for (const { pattern, write } of OLD_NAMES)
      for (const match of line.matchAll(pattern))
        if (!STILL_READ.some(({ files, name }) => files.test(file) && name.test(match[0])))
          found.push({ file, line: index + 1, name: match[0], write });
  return found;
}

/** The old names in a file's own path, which a search of its text misses. */
export function oldNamesInPath(file: string): Found[] {
  return oldNamesIn(file, file).map((found) => ({ ...found, line: 0 }));
}

function main(): void {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const files = execFileSync("git", ["ls-files", "-z"], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  })
    .split("\0")
    .filter(Boolean);
  const found = files.flatMap((file) => {
    let text: string;
    try {
      text = readFileSync(join(root, file), "utf8");
    } catch {
      // Deleted here and not committed yet, or a link to a folder.
      return oldNamesInPath(file);
    }
    return [...oldNamesInPath(file), ...(text.includes("\0") ? [] : oldNamesIn(file, text))];
  });
  for (const { file, line, name, write } of found)
    console.error(`${file}:${line}: ${name} (write ${write})`);
  if (found.length > 0) {
    console.error(`old-names: ${found.length} old name(s); HeyGM uses its own words (docs/voice.md)`);
    process.exit(1);
  }
  console.log(`old-names: none in ${files.length} files`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
