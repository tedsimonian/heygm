/**
 * Windows starts no program whose whole command line passes 32,767
 * characters, and a quote or a backslash in an argument can take two. Node
 * then answers ENAMETOOLONG and the command never runs, so a helper that
 * writes a long file through its shell wrote nothing.
 */
const LINE_ROOM = 24_000;

/**
 * For a command too long for one line on Windows: the word Git Bash's `-c`
 * takes in its place, which reads the command from the shell's input. The
 * caller writes the command there and ends it. Undefined for a command that
 * fits.
 *
 * The command runs by `eval` in the same bash, so what it exports, changes
 * and exits with is as if it stood on the line, and it finds its input empty,
 * as every command does.
 */
export function longCommandWord(command: string): string | undefined {
  const doubled = command.match(/["\\]/g)?.length ?? 0;
  if (command.length + doubled <= LINE_ROOM) return undefined;
  // i18n-exempt: shell words, run and never shown
  return 'eval "exec < /dev/null\n$(cat)"';
}
