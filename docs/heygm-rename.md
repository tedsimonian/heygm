# The HeyGM rename in the code

GM 3000 becomes HeyGM in steps (a plan, under an earlier task).
The person's answer on its code names: every code name is renamed, and the old names stay as aliases.
This page says which names the app writes now, which old ones it still reads, and how every old name left in the tree is accounted for.
Steps 9 and 10 made the app HeyGM: its words, its identity, its folders, its packages and its release names.

## What this build writes, and what it still reads

The code names follow one spelling, `OWN_SPELLING` in `src/shared/codeNames.ts`: `gm` since step 8, where GM 3000 wrote `gm`.
The app's identity as a system knows it - its bundle id, data folders, background label and work folder - follows `OWN_IDENTITY`, which is `gm` since step 10, with the bundle id `com.heygm.heygm` (`.dev` for development) and `HeyGM.app` (`APP_IDENTITIES`).

| Name | Written now | Still read |
| --- | --- | --- |
| A setting | `HEYGM_<NAME>` | `FM3000_<NAME>`; the newer name wins (`src/shared/envSettings.ts`) |
| A channel on the connection | `gm:` to a side that reads it | `gm:`, and `gm:` is written to a side from before the rename (`docs/connection.md`, "Two spellings") |
| The update and download orders | `gm:gm:update`, `gm:gm:update-download` and `gm:gm:update-progress` in every spelling (`FROZEN_CHANNELS`) | - |
| A card's hooks | `data-gm-*`, the `gm-*` classes, `gm.action`, `gm.stage`, `window.gmAction` | `data-gm-*`, `gm-*`, `window.gm`, `window.gmAction` (`docs/ui-plugins.md`, the bridge's hooks) |
| The window's API | `window.heygm` | `window.gm`, the same frozen API |
| A panel's modules | `@heygm/ui`, `@heygm/contracts` | `@gm/ui`, `@gm/contracts` (`docs/personal-panels.md`) |
| The workspace's types | `heygm-env.d.ts` | `gm-env.d.ts` is removed at the next seed |
| The host global of panel modules | `__heygmHost` | `__gmHost` |
| A task command | `heygm-browser-axi` | `gm-browser-axi`, a link to the same launcher (`docs/axi-commands.md`) |
| The Claude seat's tools | `mcp__heygm__<name>` | `mcp__gm__<name>` in a recorded or resumed conversation |
| Kept work, a seeded workspace, a source ref | `refs/heygm/kept/`, `refs/heygm/home-main`, `refs/heygm/sources/` | `refs/fm3000/...`; a computer before protocol 8.4 is named the older ones (`docs/work-mode.md`) |
| A pairing link | `heygm://join?`, which Devices shows | `gm3000://join?`, which a computer from before the rename built (`docs/devices.md`) |
| A downloaded artifact | `.heygm-artifacts/` | a computer before protocol 8.4 writes `.gm-artifacts/` |
| A task's temporary folder marker | `.heygm-temp` | `.fm3000-temp` (`docs/task-retention.md`) |
| A task export | `heygm-tasks/1` | `fm3000-tasks/1` |
| The development package's stamp | `heygmBuildFlavor` | `fm3000BuildFlavor` |
| The vendored git's stamp | `.heygm-source` | `.fm3000-source` |
| The app's SSH key comment | `heygm` | `gm-3000` |
| The data folders | `heygm`, `heygm-dev` | `gm-3000`, `gm-3000-dev`, which the one-time move brings in once and keeps as the recovery copy (`docs/saved-data-compatibility.md`) |
| The background work's label | `com.heygm.heygm.work` (`.dev.work`) | `com.kunchenguid.gm3000.work`, which the move hands over (`docs/work-mode.md`) |
| The Linux package and command | `heygm`, `/opt/heygm/heygm` | `gm-3000`, which the package replaces, conflicts with and provides, and its program paths, left as links (`docs/linux-packages.md`) |
| The development signer | `~/.heygm/local-codesign`, "HeyGM Local Dev" | `~/.gm-3000/local-codesign`, left as it was for a rollback (`docs/local-code-signing.md`) |
| The release | the configured public destination (`packaging/release-source.json`), `v<version>` tags, universal ZIPs and disk images, and independent Stable/Alpha metadata | Both Homebrew taps, casks, app-prefixed tags and update files remain supported alongside direct installers; activated old-cask channels keep their usual upgrade path (`docs/alpha.md`, "The old-cask switch") |
| The design skill | `.claude/skills/heygm-design/` | `gm-3000-design`, which a personal workspace seed takes away |

Names nothing outside one run reads - scratch and socket folder prefixes and log prefixes - are renamed outright.
The app's git author is `HeyGM <heygm@localhost>` since step 9, one constant in `src/core/workspace/git.ts` (`APP_GIT_NAME`, `APP_GIT_EMAIL`) for every commit the app makes for itself and for a batch's scratch commits; the address has no account behind it on any forge, so no one else's profile is linked to those commits.
A repository the app made before keeps the author it was given.
Unless its connection has an explicit commit identity, a helper's commits carry the name the computer's saved git settings give; when they give none, the signed-in GitHub, GitHub Enterprise or GitLab account's private commit address, and the same `HeyGM <heygm@localhost>` only when there is none either (`docs/forge.md`, "Commit identity on a connection"): its session's shell carries that name in `GIT_AUTHOR_*` and `GIT_COMMITTER_*` (`src/core/workspace/commitName.ts`).

## The words

Step 9 renamed the words a person reads and the words the models read: the app is HeyGM, and the agent the person talks to is "your GM", a common noun, never a name (the person's answer on an earlier task).
The design skill's `copy/Vocabulary.prompt.md` is the one home of that rule.
Code names built on `gm` - identifiers, files, stored values such as a card's author `gm` - stay; only how they are shown changed.

## Every old name, accounted for

`scripts/old-names.ts` is the ledger: it finds every old name in the files git sees, tracked or new - a name with 3000 in it, GM 3000 spelled with a space, a hyphen or neither, and GM 3000's code names above - and classifies each by rule as a reader, an identity, words or history.
`pnpm check` runs it, and it refuses an old name no rule classifies, so new code writes HeyGM's names.
A **reader** is code that reads an old name, and the test that holds it.
An **identity** is a name a system outside the code holds: GM 3000's bundle id, data folders, packages, casks, tags and development signer, which step 10 renamed and the move, the old-cask switch and the Linux packages still name; GM 3000 itself, the app still installed on a computer, which the move, its hand-over and the old-cask switch take over from; GM 3000's repository, which step 11 moved to the archive ("The repository" below); and names another program or a saved hash keeps, such as the Ollama alias, the placement salts and the Diagnostics series.
**Words** are the product's old name kept on purpose in prose: the vocabulary's never-say column; step 9 renamed the rest.
**History** is what was published or recorded: the changelog, release notes, contract revisions, recorded fixtures and cited design records.

`node scripts/old-names.ts --counts` counts them by family and class, and `--list` names each with its file and line.
A step that renames an identity or words removes its rules once nothing matches them; an old name kept on purpose gets a rule that says why.

## The repository

The code lives in `tedsimonian/heygm`, whose history starts at one parentless commit of the tree HeyGM's earlier project held once every check had passed on it.
That earlier project is `tedsimonian/heygm-archive`, where HeyGM's own history from step 11 until the move stays: its commits, tags, releases and pull requests.
Its history in turn started at one parentless commit of the tree GM 3000's main held once every check had passed on it (step 11).
GM 3000's repository is `tedsimonian/gm-3000-archive`: its commits, tags, releases and pull requests stay there, and GitHub forwards `kunchenguid/gm-3000` to it.
The archive stays open to pull requests, so a GM 3000 task (key PI3) still delivers there; new work starts in HeyGM contributors (key HGM).
A pull request, issue or commit number from before step 11 belongs to GM 3000's archive, and one from before the move to `tedsimonian/heygm` belongs to `tedsimonian/heygm-archive`.
The release records (`release-notes/archive.json`, `packaging/phone-release-archive.json`) name that history `tedsimonian/heygm`, the name it published its tags and phone builds under.

## A fresh history

Step 7 carries the release record across the new repository's one parentless commit: `release-notes/archive.json` (`docs/release-notes.md`, "A fresh history").

## Tests

`tests/old-names.test.ts` holds the ledger's refusal of a new old name; each reader's own test holds the name it reads, beside its new name.
