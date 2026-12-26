# About this fork

HeyGM started from [Infinitary](https://github.com/infinitary-labs/infinitary-apps) by Infinitary Labs, Inc., commit `0fca0ae523b9c3c5bac1df47e4ee6b62dbe1adcc` (2026-12-26), under the MIT License.
Infinitary Labs does not make, support or endorse this project.
The Infinitary name and logo belong to Infinitary Labs. They appear here only to say where the code came from.

## What changed

- **Name.** Every use of the original name became HeyGM, except in the license files, the old changelog, the old release notes and `rebrand/`.
- **Web addresses.** The original addresses became addresses that end in `.invalid`, which can never open. So this app cannot call the original developer's servers by mistake.
- **Import from the First Mate terminal tool.** Removed.
- **Community links and translated readmes.** Removed, because they led to the original project's pages.
- **Contributor agreement.** Removed, because it was an agreement with Infinitary Labs.
- **Automatic GitHub jobs.** The original jobs moved from `.github/workflows/` to `.github/upstream-workflows/`, where GitHub does not run them. They need the original project's own machines and keys. Move one back when we want it.
- **Docs website.** `website/` is new and belongs to HeyGM. `docs-site/` is the original one and is not published.
- **Game craft.** Added a runbook with 19 game skills from gamedev-craft and our own job recipes and design lessons, and a second one for "this is not fun".
- **Game code.** Added our own skill, `game-code`, on simple code structure and choosing a coding language.
- **Game systems.** Added our own skill, `game-systems`, with a map of how a game's systems connect and a checker that finds clashes (`docs/game-systems.md`).
- **Game checks.** HeyGM builds, tests and plays a game with a map before it asks the person to accept a version (`docs/game-map.md`).
- **The GM.** The agent the person talks to is called the GM in every language.
- **Game languages.** Added our own skill, `game-languages`, with a checker for a game's translation files.
- **Game tools.** Settings → Integrations has buttons for Unity, Unreal Engine, Godot, Blender, PixelLab, Tripo, ElevenLabs and Meshy. Actions that may cost money always ask first (`docs/integrations.md`, "Game tools" and "Paid actions").

## Not changed yet

- The app icon and logo, and the pictures in `docs-site/` and `resources/readme/`, are still the original ones. They must be replaced before any public download.
- The words "first mate", "crewmate" and "captain" in code, in the developer pages under `docs/` and in what the models are told. A person reads "GM", "crew" and "you".
- Short code names such as `inf:` and `fm:`, and task numbers such as `INF-1` in comments.

## Tests that still fail

Only part of the full test set has been run on HeyGM so far. In that part, these fail:

- `tests/contributor-agreement.test.ts`, one test in `tests/outside-intake.test.ts` and two in `tests/release-announce.test.ts` test the original project's agreement, security address and X posts, which HeyGM does not use.
- One test each in `src/core/session/stagedPlugins.test.ts` and `src/core/runbooks/runbooks.test.ts` fail when run as the root user. They fail the same way in the original.

## How to rename it

```sh
node rebrand/rename.mjs --from rebrand/brand.json --to rebrand/<new>.json --dry-run
```

Copy `rebrand/brand.json` to the new file, change its values, then run the command again without `--dry-run`.
