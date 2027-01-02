# The studio's commit name

An approved plan, part 1: commits the studio makes carry the person's own name wherever the computer has one, and otherwise one plain HeyGM identity.
The helper core told every helper to give a stand-in commit name per command with `git -c user.name=... -c user.email=...`, and helpers read it as a rule, so commits on computers that already had the person's name carried made-up names instead.
The host now sets each helper session's commit name itself: when the session opens, the computer it runs on resolves the name git would use from saved settings alone (`src/core/workspace/commitName.ts`), or HeyGM when none is saved, and the session's shell carries it in `GIT_AUTHOR_*` and `GIT_COMMITTER_*`, which outrank `-c` and every saved setting.
The helper core's sentence is replaced; its one home stays the core.

Served sentences removed or altered (`node scripts/served-sentences.ts`):

- Helper, prompt. Before: "Give a stand-in commit name per command only, as git -c user.name=... -c user.email=...; git config user.* in your working copy writes the clone other tasks share."
  After: "Commit under the name your shell already gives in GIT_AUTHOR_* and GIT_COMMITTER_*; never pass or save another, but clear them for a test run whose commits check their own name."
  Mark: dropped. The cut words are the stand-in instruction itself, which the host's own name replaces, and "git config user.* in your working copy writes the clone other tasks share", whose rule "never ... save another" keeps and whose reason no longer reaches a studio commit, since the session's own name outranks a saved one; a computer that runs work also drops any saved name before it prepares each working copy (`docs/work-mode.md`).

The new sentence's last clause is the person's answer to the review of this change, "Add a clause: such tests clear the app's name first": the shell's variables outrank the name a project's own tests set, so a test that commits under a fixture name and checks it fails only inside a helper's shell.
The new sentence costs about 40 tokens, as the old one did.
