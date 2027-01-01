# About this fork

HeyGM started from [Infinitary](https://github.com/infinitary-labs/infinitary-apps) by Infinitary Labs, Inc., commit `0fca0ae523b9c3c5bac1df47e4ee6b62dbe1adcc` (2026-12-26), under the MIT License.
Infinitary Labs does not make, support or endorse this project.
The Infinitary name and logo belong to Infinitary Labs. They appear here only to say where the code came from.

## What changed

- **Name.** Every use of the original name became HeyGM, except in the license files and `rebrand/`.
- **Web addresses.** The original addresses became addresses that end in `.invalid`, which can never open. So this app cannot call the original developer's servers by mistake.
- **Import from the First Mate terminal tool.** Removed.
- **Community links and translated readmes.** Removed, because they led to the original project's pages.
- **Old release history.** The original's release notes, their pictures, its changelog and its readme pictures are removed. `release-notes/` holds only HeyGM's own. The first commit still has them.
- **Contributor agreement.** Removed, because it was an agreement with Infinitary Labs.
- **Automatic GitHub jobs.** The original jobs moved from `.github/workflows/` to `.github/upstream-workflows/`, where GitHub does not run them. They need the original project's own machines and keys. Move one back when we want it. The 27 that only served the original's batches, alphas and releases are removed, with the scripts and tests that only they used; version 0.2.0-beta.7 still has them, and some comments and pages still name them. The rest stay for the installers, the phone apps, the original docs website and requests from outside. Our own checks for pull requests are new: `docs/contributions.md`. Our own nightly run plays every window test: `docs/testing/nightly-window.md`.
- **Releases.** Our own (`docs/releases.md`): a change file in each pull request, plain version numbers where everything below 1.0 is a beta, and installers and updates from this project's GitHub. It is off until the maintainer turns it on. The original published to its own servers.
- **Docs website.** `website/` is new and belongs to HeyGM. `docs-site/` is the original one and is not published.
- **Words and links.** The agents that work for the GM are called helpers wherever a person reads about them. Settings, Community shows our GitHub page; its Discord and X rows are kept in the code and appear once `src/shared/releaseTracking.ts` has an address for them.
- **Look.** Our own: colors, fonts, buttons and the Home table with the GM's console and its cartridges (`rebrand/looks/cartridge.json`, `docs/crew-stage.md`, "The cartridge table"). All of its pictures come from our own Blender scenes. The logo, the app icon and the picture behind the Mac installer are our own drawings.
- **Game craft.** Added a runbook with our own game skills and a guide for the GM. Parts of the guide are adapted from gamedev-craft.
- **Game notebook.** Added a notebook for each game, kept in the game's own folder. Helpers read the newest version, and a change is told only to those at work on that part (`docs/game-notebook.md`).
- **Story.** Added a Story screen where people write and approve their game's story, a tool the AI helpers read it with, and a setting for the model that writes (`docs/story.md`). Parts are adapted from Story Boarder.
- **Game code.** Added our own skill, `game-code`, a page of facts for choosing a coding language.
- **Game techniques.** Added our own skill, `game-techniques`, on choosing how saving, storage, levels, luck and enemies work, with a script that draws what each choice gives the player, and when a small playable demo is worth making.
- **Game checks.** HeyGM checks every version of a game before it asks the person to accept it: it builds, tests and plays a game with a map, and opens and watches a web game without one (`docs/game-map.md`).
- **The judge.** A second AI of the person's own reads each version of a game against their vision page, sends a broken line back once and then only advises (`docs/game-judge.md`).
- **Keep building.** The person can let the parts of a game's plan follow each other; it stops and says why when something needs them (`docs/game-path.md`, "Keep building").
- **The GM.** The agent the person talks to is called the GM in every language.
- **App icon and logo.** Our own: the GM's console (`scripts/render-app-icon.mjs`).
- **Game art and sound.** Added the asset folder, its checks and license records, the limit for paid jobs, and the import into engines (`docs/game-assets.md`).
- **Game languages.** Added our own skill, `game-languages`, with a checker for a game's translation files.
- **Console games.** Added our own skill, `game-consoles`, for Xbox, PlayStation, Nintendo Switch and Steam Deck, from public pages only.
- **Multiplayer and balance.** Added our own skills, `game-multiplayer` with a bad internet tester and `game-balance` with a match results checker.
- **Plugins from other AI tools.** Settings → Runbooks takes the address of a skill or plugin made for another AI tool, shows what it brings and what it costs in tokens, and adds it after a yes (`docs/runbooks.md`, "Skills and plugins from other tools").
- **Game tools.** Settings → Integrations has buttons for Unity, Unreal Engine, Godot, Blender, PixelLab, Tripo, ElevenLabs and Meshy. Actions that may cost money ask first, unless a listed price fits the person's limit for paid jobs (`docs/integrations.md`, "Game tools" and "Paid actions").
- **Player messages.** On New Game+ a game can gather what players say in Discord, Slack, Gmail, Steam's reviews and crash tools, sorted into notes with a daily card from the GM (`docs/game-path.md`, "Player messages"). Settings → Integrations has buttons for Sentry, BugSplat and Firebase Crashlytics.
- **After release.** Added our own skills `game-crash-reports`, with a script that groups crash reports, and `game-updates`, with one that checks patch notes for each store.

## Not changed yet

- The pictures in `docs-site/` and the phone apps' icons are still the original ones. They must be replaced before any public download.
- The words "first mate", "crewmate" and "captain" in code, in the developer pages under `docs/` and in what the models are told. A person reads "GM", "helper" and "you", in every language.
- Short code names such as `inf:` and `fm:`, and task numbers such as `INF-1` in comments.

## Tests that still fail

Some tests make a file or folder unreadable, then check what the app does. The root user can read everything, so these fail when tests run as root, here and in the original. Run tests as an ordinary user to avoid this. Files with such tests include:

- `src/core/claude/claudeFolderMove.test.ts` and `claudeRollingSession.test.ts`
- `src/core/crewReportFiles.test.ts` and `overflow.test.ts`
- `src/core/integrations/savedOutsideData.test.ts`
- `src/core/homeMove/handOverJournal.test.ts` and `outsideWordsSetAside.test.ts`
- `src/core/placed/loadLine.test.ts`, `loadLine.stopped.test.ts` and `schedulerSwitches.test.ts`
- `src/core/runbooks/runbooks.test.ts`
- `src/core/secrets/taskUsesElsewhere.test.ts`
- `src/core/session/stagedPlugins.test.ts`
- `src/main/linkCommand.test.ts`, `runCommand.test.ts` and `startAtBoot.test.ts`

These fail the same way on the original in our Linux container:

- One test each in `src/core/pi/modelRuntime.test.ts` and `src/core/models/accountStore.test.ts`.
- `card-block-copy.test.ts`, `card-head-narrow.test.tsx`, `crew-under-rail.test.tsx`, `language-window.test.tsx` and `thread-settings-caret.test.tsx` in `tests/browser/`.
- `tests/e2e/card-minimize.spec.ts`, which never finishes there.

The quick tests and the `tests/browser/` tests have each run once in full. Of the real-window tests in `tests/e2e/`, 12 of about 600 files have run.

## How to change the look

One file sets the colors, fonts, text sizes, corners and buttons for the whole app. See [rebrand/looks/README.md](rebrand/looks/README.md).

## How to rename it

```sh
node rebrand/rename.mjs --from rebrand/brand.json --to rebrand/<new>.json --dry-run
```

Copy `rebrand/brand.json` to the new file, change its values, then run the command again without `--dry-run`.
