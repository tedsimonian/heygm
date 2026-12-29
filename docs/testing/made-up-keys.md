# A made-up key

Repo rule: this is how a test here writes a key, and no app behavior reads it.

The repository is public, so no file in it holds text shaped like a service's key, a made-up one included.
GitHub's secret alerts and every scanner read such text as real, and a real key could hide among them.

- A test that needs a key's shape joins it from parts, so the value is whole only while the test runs: `const KEY = ["ghp", "madeUp0madeUp1madeUp2"].join("_")`.
- Where the shape does not matter, the value is plain words with no key's prefix.
- No test needs a real key: accounts, models and services are stand-ins (`docs/e2e-contracts.md`).

`node scripts/key-shapes.ts`, which `pnpm check` and `pnpm check:quick` run, refuses text of 16 or more characters in a format the app hides (`KEY_FORMATS`) or in one of its own list.
It names the file, the line and the format, never the text.

A real key that got in is switched off where it was made: taking it out of the file does not undo the push.
