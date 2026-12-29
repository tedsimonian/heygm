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
A pull request that changes the workflow or its script plays it too.

One file on one computer:

```sh
pnpm exec playwright test --no-deps tests/e2e/<file>.spec.ts
```

What it does not see: Windows, a Mac, a real sign-in, a real AI and a real microphone.
