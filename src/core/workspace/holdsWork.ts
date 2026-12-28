import { git } from "./git";

const filesOf = (listed: string): string[] => listed.split("\0").filter(Boolean);

/**
 * Whether `main` already holds the work saved at `saved`: a merge of it
 * would leave `main` as it is. With `tied`, whether `main` has a version of
 * its own of every file the work changed since the two parted.
 */
export async function holdsWork(
  repoDir: string,
  main: string,
  saved: string,
  tied: boolean,
): Promise<boolean> {
  try {
    const [merged, stands] = await Promise.all([
      git(repoDir, ["merge-tree", "--write-tree", "--no-messages", main, saved]),
      git(repoDir, ["rev-parse", `${main}^{tree}`]),
    ]);
    if (merged === stands) return true;
  } catch {
    // The two clash, or share no past: only the files can tell.
  }
  if (!tied) return false;
  try {
    const base = await git(repoDir, ["merge-base", main, saved]);
    const changed = async (to: string) =>
      filesOf(await git(repoDir, ["diff", "--name-only", "--no-renames", "-z", base, to]));
    const [asked, brought] = await Promise.all([changed(saved), changed(main)]);
    const there = new Set(brought);
    return asked.length > 0 && asked.every((file) => there.has(file));
  } catch {
    return false;
  }
}
