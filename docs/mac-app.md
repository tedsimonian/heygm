# The Mac app

HeyGM is built for the Mac on GitHub's own Mac machines, without an Apple developer account and without a secret.
It is one app for every Mac: `arm64` and `x86_64` in the same file.

## What builds it

`.github/workflows/mac-app.yml` builds the app with `electron-builder.mac.yml`, copies it into Applications, opens it and presses its window buttons.
It keeps the pictures it took as the artifact `mac-check`.
It runs on a pull request that touches packaging, by hand, or when another workflow calls it with a `version`.

## The installer is off

A run makes no installer until the owner sets the GitHub repository variable `MAKE_INSTALLERS` to `on`.
With it on, the same run makes `HeyGM-<version>-mac-universal.dmg` and `.zip`, installs from the `.dmg`, and uploads both as the artifact `mac-installer`.

## Opening it the first time

The app is signed "ad hoc", which names no developer, because a named signature needs Apple's paid program. macOS therefore refuses the first opening.
The person opens System Settings, Privacy & Security, and presses "Open Anyway" once.

## Updates

Apple's updater accepts only an app signed by the same named developer, so this app cannot replace itself.
A Mac user downloads the newest copy and puts it in Applications over the old one; their games and settings stay.

## What stays Apple's

The window is the same as on Windows and Linux (`docs/testing/same-window.md`). macOS itself draws the menu bar at the top of the screen,
its own pop-ups and the way letters are smoothed,
and its shortcut key is ⌘ where the others have Ctrl.
