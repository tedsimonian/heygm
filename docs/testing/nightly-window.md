# The nightly window tests

Every night `.github/workflows/nightly-window.yml` plays each test that opens the app in its real window: all of `tests/e2e` and `tests/renderer`.
A pull request plays only a few of them (`checks.yml`, the `window` job), since all of them take hours of computer time.
It runs on GitHub's own Linux machines and holds no key.

The tests are split over 12 machines by the time each file took (`scripts/journey-groups.ts`), at most 8 at once, so pull requests still find free ones.
A test that fails is played once more.

## Reading a night

The last job, "Nothing new is broken", puts the whole night on its page (`scripts/nightly-window.ts`):

- **Newly broken** or **Did not finish** makes the night red.
- **Known to be broken** is what `tests/e2e/nightly-known.json` lists.
  It is still played and still named, but stops nothing, so a red night always means something new.
- **Mended** names a listed test that passed: take it off the list.
- **Passed on a second try** names a test that is not steady.

The list only gets shorter.
A change that breaks a test repairs it, or repairs the app, and never adds it here.

Each part keeps the pictures and records of what failed for 7 days, under "Artifacts" on the run's page.

## Playing it by hand

On GitHub: Actions, Nightly window tests, Run workflow.
A pull request that changes the workflow, its script or the list of known failures plays it too.

One file on one computer:

```sh
pnpm exec playwright test --no-deps tests/e2e/<file>.spec.ts
```

## Windows and Mac

`.github/workflows/nightly-window-systems.yml` plays the same tests on GitHub's Windows and Mac machines, in 16 and 8 parts.
Each system has its own list, `tests/e2e/nightly-known-windows.json` and `tests/e2e/nightly-known-mac.json`, and its own last job, "Nothing new is broken on windows" and "on mac".
The log of a part that failed also says what each failed test said, and the last words of the apps it started.
The lists follow the same rule: they only get shorter.

A test file must load on every system, since one that stops while it loads stops the whole part.
So read what a system may lack, such as `/bin/sh`, inside a test, or through a helper like `tests/helpers/programName.ts`.
