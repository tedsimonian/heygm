# Updates in each store

Read from each store's own pages on 26 December 2026. Stores change their rules, so open the linked page with the person before they press anything. Read only the stores in use.

## Steam
- **Notes:** Steam does not force them. It [asks for them](https://partner.steamgames.com/doc/marketing/event_tools/type_patchnotes) after each new build, and says to post them even for small changes. A title and a text are enough. No length limit is given.
- Link the notes to the build, or players do not see them beside the download. An old post cannot be linked to an older build.
- **Test first:** put the build on a [test branch with a password](https://partner.steamgames.com/doc/store/application/builds). Set the password before the build goes there.
- **Go out:** set the build live on the default branch. Everyone who owns the game gets it. Steam asks for a yes on a phone.
- **Go back:** the builds page keeps older builds, and [an older one can be set live again](https://partner.steamgames.com/doc/sdk/uploading).
- **Big update:** use the "Major Update" post, and consider an [Update Visibility Round](https://partner.steamgames.com/doc/store/updates).

## itch.io
- **Notes:** a [devlog post](https://itch.io/updates/introducing-devlogs). It reaches followers' feeds, and the new files can be attached. Not required.
- **Go out:** upload the new files, or use [butler](https://itch.io/docs/butler/pushing), which sends only what changed. Give it the version with `--userversion`.
- Players with the itch app are updated by themselves. Players who downloaded a file are **not**, so the game can check for a newer version and tell them.
- **Go back:** there is no button. Staff said to [upload the older version again](https://itch.io/t/238316/build-version-history-can-i-revert-to-a-previous-build). That answer is from 2018, and players still asked for a button in 2025.

## Epic Games Store
- **Go out without a new review:** only for an [update that repairs something broken](https://dev.epicgames.com/docs/epic-games-store/publishing-tools/publishing-process/patch-live-builds). Use **Make live update** and the type **Bugfix**. New content, a new platform or a change to the age rating needs a review, so plan extra time.
- **Go back:** we found no page on it. Ask Epic's support before the first update, and keep the older build ready to upload.
- **Notes:** we found no rule or limit in Epic's public pages. Look in the Developer Portal.

## Google Play
- **Notes:** at most [500 characters for each language](https://support.google.com/googleplay/android-developer/answer/9859348), with the language around them, such as `<en-US>`. No advertising, and no asking players to do something.
- **Go out in steps:** a [staged rollout](https://support.google.com/googleplay/android-developer/answer/6346149) starts with a small share of players. It does not grow by itself. It is not there for the very first release.
- **Go back:** stop the rollout. New players then [get the version before](https://support.google.com/googleplay/android-developer/answer/16285429), but players who already updated keep the broken one. They need a new, higher version with the fix.
- **First release:** a personal account made after 13 November 2023 must first run a [closed test with 12 testers for 14 days in a row](https://support.google.com/googleplay/android-developer/answer/14151465). Say this early, because it moves the date.
- Upload the debug symbols with every version.

## Microsoft Store
- **Notes:** "What's new in this version", at most [1,500 characters](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/add-and-edit-store-listing-info). Leave it empty for the first release.
- **Go back:** not checked. Read Microsoft's pages on gradual rollout first.

## Web
- **Your own site:** keep the older version in its own folder, so going back is one change. Give changed files new names, or browsers may mix old and new files.
- **CrazyGames:** send the new files, and [they are checked](https://docs.crazygames.com/faq/), usually on the same working day. Games in "Basic Launch" change at once.
- **Notes:** put them in the game's menu.

## Any other store
Find four answers on the store's own pages before the first update: how long a review takes, how to test with a few people, how to go back, and what notes must hold.
