# Releases

HeyGM ships for Windows, Mac and Linux, always the three together, from one version of the code.
Everything a release needs lives in this project's own GitHub: no other server and no paid account.

## The switch

Every merge into `main` makes a release page with its version and notes, but installers are off.
`.github/workflows/release.yml` builds none until the repository variable `MAKE_INSTALLERS` is `on`.
Only the owner decides when: the words are "Create the installers".
The Mac build is a workflow of its own (`docs/mac-app.md`) that the release calls, and it reads the same variable, so there is one switch.

| | Installers off | Installers on |
| --- | --- | --- |
| Version, changelog and release page | Yes | Yes |
| The page says | What is new | What to download, then what is new |
| Windows, Mac and Linux files | None | All of them, or no release |
| Installed copies are offered the version | No | Yes |
| The product page builds again | No | Yes |

The product page's download button must skip a release that holds no files, because pages with notes alone stay in the list.

## From a change to a release

1. A pull request adds one change file, which says what changed in a player's words and how big it is.
2. The pull request merges into `main`, and "Checks" passes there.
3. The release job picks the next version from the change files and writes it into `package.json` and `CHANGELOG.md` (`scripts/release-version.ts`).
4. With installers on, GitHub's own machines build them, each from that same commit.
5. A draft release takes the notes and every file, and only then becomes public (`scripts/release/`).
6. With installers on, the update files on the `update-feed` branch name the new version, so installed copies find it.
7. The version and the changelog come back to `main` when it takes them ("If main takes only pull requests").
8. With installers on, the product page builds again, so its download button leads to the new files.

The app shows the same notes after it updates, from the same change files (`docs/release-notes.md`).
If a step fails, nothing after it happens, and the next merge makes the next release with everything in it.
Two merges close together may share one release.

## How big is the change

`"bump"` in the change file says it.

| `bump` | Use it for | Example: 0.2.0 becomes |
| --- | --- | --- |
| `patch` | A fix, or work people do not notice | 0.2.1 |
| `minor` | Something new | 0.3.0 |
| `major` | Something people already have stops working | 0.3.0, and 2.0.0 after 1.0.0 |

```json
{
  "bump": "patch",
  "entries": [],
  "exclusions": [{ "id": "my-change", "reason": "Why people do not notice this." }]
}
```

`node scripts/release-notes.ts change --base origin/main` checks the file, and so does every pull request.
The biggest change since the last version decides the number.

## Beta

Everything below 1.0 is a beta, and the number says so by itself: 0.2.0, 0.2.1, 0.3.0, with nothing after it.
A version below 1.0 never becomes 1.0.0 by itself, not even with a `major` change.
Only the owner decides when 1.0.0 comes, and that pull request changes `raised` in `scripts/release-version.ts`, which holds the rule.

The tags from `v0.2.0-beta.1` to `v0.2.0-beta.22` stay as they are, and 0.2.0 follows them.
GitHub shows each release as a normal one, not as a pre-release.
In the app both update channels, Stable and Beta, carry these versions, and a version below 1.0 is never called stable.

## Large features

A large feature gets its own branch, such as `feature/studio-screens`.

- Each piece is a pull request into the feature branch, with its own change file.
- A piece merges there once "All checks" is green on its exact commit.
- After each merge into `main`, `main` is merged into the feature branch.
- One pull request brings the finished feature to `main`, after a test on Windows with a real AI and the owner's yes.

So a feature makes one release, not one for each piece.

## License texts

Every download carries the license texts of other people's work in its `licenses` folder.

- The build writes `npm-packages-LICENSES.txt`: every npm package the app depends on or bundles, with its text (`scripts/package-licenses.ts`).
- A package with no text of its own stops the build: put the text from its source in `packaging/license-texts` and name it in `KEPT_TEXTS`.
- Other work, such as a font, adapted code or a program, gets a line in `NOTICE` and its text under `extraResources` in `electron-builder.yml`.
- Packing stops when a license file the configuration names is missing (`scripts/check-packed-licenses.mjs`).

## Updates on each system

| System | What the person does |
| --- | --- |
| Windows | Presses Update. HeyGM downloads the new version, checks it and restarts. |
| Linux | Presses Update for the AppImage, the Ubuntu package and the Fedora package (`docs/linux-packages.md`). |
| Mac | Downloads the new version and installs it over the old one. |

### Mac

macOS lets an app replace itself only when a paid Apple certificate signed it ([Electron's own page](https://github.com/electron/electron/blob/main/docs/api/auto-updater.md)).
HeyGM has none, so `packaging/release-identity.json` says `"signed": false`.
Such a copy still finds new versions, says that a Mac needs a new download, and opens that version's page.
Games and settings live outside the app, in the person's own data folder.
Expect macOS to ask for Open Anyway again after each download, because the free signature changes with every build.
Once there is a certificate, `"signed": true` and a signing step bring the Update button back.

## If main takes only pull requests

The rule in `.github/rulesets/main.json` is on, and it also stops the release job from writing the version to `main`.
The release still goes out, the job shows a warning, and the next release starts from the last one's tag, so no version is used twice.
The version in `package.json` and `CHANGELOG.md` on `main` then stay behind; the newest tag holds the right ones.
Any pull request may bring them to `main` by merging the newest version's tag into its branch.

## Before the installers

Do these in order.
No installer is public before step 4.

1. Build two versions for Windows and Linux without publishing them, install the first and press Update to get the second.
   `scripts/windows-update-source.ts` and the `update` job in `.github/upstream-workflows/windows.yml` do this for Windows.
2. On a Mac, open the installer and check that both icons and their names sit inside the picture's label and screen.
   Start HeyGM, then install a newer build over it and check that games and settings stay.
3. Show the owner the version number and the notes (`node scripts/release-version.ts next`), and wait for a yes.
4. Set the repository variable `MAKE_INSTALLERS` to `on`.
   The next merge into `main` makes the first release with files.
5. Download each file from the product page and open it.
