# Public CI and release access

This page describes the original project's setup, whose jobs in `.github/upstream-workflows/` do not run here.
HeyGM has no contributor agreement, and its check is removed; where this page still names it, nothing runs.
HeyGM's own rules are in `docs/contributions.md`.

`heygm` is the new home for development, pull requests, batches and releases after cutover.
The existing private repository keeps running until that switch.

## Pull requests and runners

`heygm` is public and open to pull requests from everyone: pull request creation is set to all, and forking is on.
Set fork run approval to require approval for all external contributors, and read it back ("Outside contributors").
Read back effective access, including team and organization grants, rather than using the displayed account role alone.
The swept batch accepts only pull requests whose head repository is the current repository, from its reserved branch prefix into the default base branch.
A fork's pull request never starts it, even when its branch looks like an internal batch.

## The project's own Linux jobs

The project's own Linux jobs run on GitHub's hosted Ubuntu, which costs nothing a minute in a public project and leaves the project's own machines to the Mac, Windows and signing work.
The branch check each push of a task branch starts runs there too (INF-6330's plan): on hosted four-processor Ubuntu its steps take about as long as on the project's own Linux places, so those places no longer hold it.
Leave the repository variables `LINUX_RUNNER` and `RELEASE_LINUX_PACKAGES_RUNNER` unset on the destination, and set `LINUX_QUEUES` to `{"watch":"shell-pc-linux"}`: every Linux job but one then falls back to `ubuntu-24.04` (`docs/testing.md`, "Each Linux job's kind").
The one exception is the swept batch's watch, which reads the run while a failure can still cancel batch work: it takes one of the PC's Linux places, so it holds none of GitHub's Linux machines the batch's own checks queue for ("The swept batch" in `docs/testing.md`).
Only the project's own batch branches reach it, never an outside fork's.
An outside contributor's pull request takes hosted Ubuntu before any variable, so no variable can send it to the project's own machines ("Outside contributors").
The existing private project keeps its variables until it is archived, since GitHub bills its hosted minutes.
The Windows installer's unsigned build runs on hosted `windows-2025` whenever `WINDOWS_RUNNER` is unset (`docs/windows.md`, "The checks"); leave it unset.
The batch and the alpha run the Mac lanes (the Mac's unit tests, replay and package, seven parallel journeys groups and nine of ten desktop journeys groups) on GitHub's `macos-15` Macs; the tenth desktop group, the journeys GitHub's Mac runs too close to a fixed line, runs on the project's own Mac (`docs/testing.md`, "Each Mac job's kind and size"), and crew requests keep the `native` kind there.
A journey request's Mac part (`journeys.yml`) runs on GitHub's `macos-15` too, unless it holds one of those journeys (`docs/testing.md`, "Journeys on the pull request").
GitHub runs up to 50 of the organization's Mac jobs at once, so a batch's 18 hosted Mac jobs, crew requests and outside contributor Mac lanes run side by side, and the project's own Macs are left to phone checks and that one group.
The other Mac jobs, the fresh Windows 11 check, signing and TestFlight keep their runner variables and stay on the project's own machines.
Use neutral runner registration names that identify platform and queue, not people or machines.
Keep routing labels intact, and verify an ordinary internal batch and release rehearsal select their existing lanes.
Do not share reusable runner workspaces, dependency stores, caches or deployment artifacts with untrusted jobs.

## Outside contributors

An outside contributor's pull request runs only on GitHub's hosted machines, whatever the routing variables say (`docs/testing.md`, "An outside contributor's pull request"):

- the branch check and the docs site's check on hosted Ubuntu;
- the tests the swept batch runs: the code checks, every Linux test group and journey and the Linux startup fixtures on hosted Ubuntu, and the three Mac lanes on hosted macOS with every journey but the tenth desktop group's, which only the project's Mac grades and the batch runs after the click;
- each journey file the change edits three rounds and then by itself on hosted Ubuntu, and once on hosted macOS;
- the Windows installer's build on hosted Windows, when the change reaches it;
- the Android app's build, JVM tests, pictures and emulator journeys on hosted Ubuntu, when the change reaches it.

A failed test group, Mac lane or Linux journey group first runs its failed test files three more rounds on the same version in its own job, as the swept batch confirms its own, and passes when every round passes (`docs/testing.md`, "An outside contributor's pull request").
When a `contributors.yml` job fails or times out, `contributor-stop.yml` stops the remaining checks in that attempt, including queued Mac jobs; a group under its confirm has not ended, so the stop waits for it.
On each outside pull request attempt it reads the attempt and its jobs from hosted Ubuntu, without checking out code or taking write permission.
It stops each reusable workflow call through its concurrency group, keyed by run, attempt and call.
A completed attempt needs no stop; a rerun has its own groups.

Nothing from an outside change runs on the project's own machines before the captain's merge click.
The click puts it in line for the swept batch, which carries it with its author's own commits under one merge commit, and GitHub reads its pull request merged once the batch merges (`docs/forge.md`, "An outside pull request in a batch").
So from the click on, the batch's checks run it on the project's own machines with the batch's other changes, the fresh Windows 11 check and the signed installer checks included, and that batch's alpha ships it (`docs/alpha.md`); the phone check and TestFlight meet it at the next phone release (`docs/ios.md`).

Routing is not the guard: a pull request runs the check files it carries, so it can send itself to the project's own machines by editing them.
The guards are GitHub's approval of each outside run and the fork guard on the project's own runners.
Set the destination's fork run approval to "Require approval for all external contributors"; the first-time contributor options stop asking once a person has one change merged.
Approve a run only after reading the change, and read any change to the check files before approving.
The check files are what decide which checks run, where they run and what installs: `.github/`, `scripts/`, every `package.json` and `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `patches/`, `packaging/` and the `electron-builder*.yml` files.
Keep fork workflow write tokens and secrets restricted at the host: an outside pull request gets a read-only token and no secrets.

### A check requested by hand

A check requested by hand (`workflow_dispatch`) runs only a version a branch of this project holds.
GitHub hands out any commit a pull request holds, another copy's included, at this project's own address, so a request naming an outside pull request's commit or `refs/pull/<number>/head` would otherwise check out and run the contributor's code on the project's own machines.
`verify.yml`, `source-journeys.yml`, `windows.yml` and `linux-packages.yml`, the workflows whose request names the version it checks (`ref`), open with the same step, "Check a branch of this project holds the requested version":

- it reads the project's branches and tags as commits alone, with no file of any version, and fetches nothing more (`GIT_NO_LAZY_FETCH`);
- it reads the name as `actions/checkout` does: a full commit id, a branch or tag by its full name, or a short name of a branch, else of a tag;
- it passes when a branch holds that commit, whether as its newest version or an older one, and when the request names no version, so the request's own branch runs;
- it refuses a commit only a pull request or a tag holds, any other full name such as `refs/pull/7/head`, and a name no branch or tag has, and the run checks nothing.

In `verify.yml` it is a step of the `request` job, which every other job needs, so no other job of a refused request starts.
In the other three it runs before the checkout of each job that starts the run, every group of `source-journeys.yml` and the build of `windows.yml` and `linux-packages.yml`, and their later jobs need the build, so a refused version never reaches the clean Windows machine and no job checks it out.
Under the routing variables above, those first jobs run on GitHub's hosted machines; on one of the project's own places the step still runs nothing of the version, since it reads commits alone.
A call from another workflow (`main.yml`, `release.yml`, the swept batch, an outside pull request's `contributors.yml`) skips it: the caller chose the version, and an outside pull request's call runs on GitHub's machines alone.
It cannot stop a version someone with push access first put on a branch of the project; that stays the crew's safety rule above.
After a refusal only the steps that run after any failure go on, such as keeping results, and none of them checks out the requested version: a checkout's second try runs only once its first try failed, and the journeys' timing exporter checks out the workflow's own commit.
`tests/requested-version.test.ts` holds the four steps equal, holds that no checkout of the requested version and no later job runs once the step refused, and runs the step against a stand-in for GitHub's address that hands out a pull request's commit, as GitHub does.

### The pull request event policy

GitHub blocks `pull_request_target` in every public project from December 2, 2026 unless an Actions event policy allows it, and a blocked run fails without starting its job.
The registry starts on it.
The project keeps one repository Actions policy,
"From-main pull request checks",
whose body is `.github/actions-event-policy.json`:
active,
targeting that workflow file by exact path,
and allowing only the events it starts on,
`pull_request_target` and `workflow_dispatch`.
A policy is an allowlist: a workflow it targets starts only on an event it names, and every other start fails at GitHub with nothing in the workflow file to show why.
So a new trigger on that file,
or a new workflow on `pull_request_target`,
changes the file and the policy on GitHub in the same change;
`tests/actions-event-policy.test.ts` holds the file to the workflows.
Update the policy from the file with `PUT /repos/{owner}/{repo}/actions/policies/{policy_id}`, or under Settings, Actions, Policies, and read it back with `GET /repos/{owner}/{repo}/actions/policies`, which also lists any policy set above the project.
GitHub's evaluate mode, which only records what a policy would block, is for Enterprise plans alone, so the policy is active from its creation.
Workflows the policy does not target stay unrestricted, and none of them starts on `pull_request_target`.

## The registry

The public registry of panels and runbooks is the branch `registry` of this repository.
It holds `listings/`,
one file an item (`listingSchema` in `src/shared/listings.ts`),
`index.json`,
made from those files for the app to read with no sign-in from GitHub's raw address (`docs/personal-panels.md`, "Adding a listed one"),
and a README;
its first two files are `scripts/registry/branch/`.
A branch rule keeps it from being deleted or force pushed, and only an account that can write to the project, or a workflow's own token, can push to it.
`main`, its rule and its batches are untouched by it.

`registry.yml` runs from `main` on `pull_request_target` for pull requests based on `registry` alone,
on GitHub's hosted Ubuntu,
and reads a submission only as data (`tests/registry-workflow.test.ts`).

1. **Check**,
   with no secret and no write (`scripts/registry/check.ts`):
   the pull request is one commit on `registry` that changes one listing file,
   from the account that owns the listed public repository;
   listed versions never change,
   a listing gains one new version or is only taken back,
   and a harmful withdrawal stays;
   a new version's commit passes `checkListing`,
   and every file of it reads as text or as a whole still PNG,
   JPEG,
   GIF or WebP picture small enough,
   in pixels and bytes,
   to reach the model unchanged,
   at most 20 of them (`scripts/registry/pictures.mjs`).
   A take-back lists nothing new, so it goes from here to the merge.
2. **Count**: at most 3 reviews an author and 60 in all start in a day, counted one at a time from the registry's own comments; a later one waits.
3. **Review**:
   Claude Opus 5.5 through Claude Code with no tools and no other model,
   as the intake shadow runs its reader,
   reads the files,
   pictures as pictures,
   once for harm and once for whether they do what the listing says (`scripts/registry/review.mjs`).
   Anything but two clear passes lists nothing,
   and a reading the model's safeguards stop counts as unsure,
   so such a listing is refused and a report on it reaches a maintainer;
   a version whose review fails three times for any reason but the plan's limit is refused.
   The plan's token is the `intake-agents` environment's, and only that step reads it, in a job that can write nothing.
4. **Answer** (`scripts/registry/settle.mjs`): one comment says what happened.
   A passing listing merges with no person once the "Contributor License Agreement" status passes,
   as one commit on `registry` with the pull request's commit as a parent,
   so GitHub reads it merged,
   and the same commit rewrites `index.json` from the listing files.

A new pull request carries the label `registry listing`, which keeps it out of outside intake; the check-file flag and the Careful review check leave it alone.
An author who replies `/appeal` to their refused listing gets it labeled `needs maintainer`.
A maintainer lists an appealed item by merging its pull request on GitHub,
and lifts a `withdrawn` mark by editing the listing file on `registry`;
the nightly job puts either into `index.json`,
and `registry-upkeep.yml` started by hand does at once.

`registry-upkeep.yml` holds no secret and starts on no pull request event.

- A "Report a listed panel or runbook" issue,
  labeled `listing report`,
  starts `registry.yml`:
  the reviewer reads the files of the version it names,
  or the newest,
  again for harm,
  with the report as data.
  Only a harmful verdict withdraws the listing (`withdrawn`, reason `harmful`) and labels the issue `needs maintainer`.
  One it is not sure of, one naming an unlisted version or files that cannot be fetched or read, and one whose review fails three times also reach a maintainer, and change nothing.
  A report with nothing to review is answered and closed.
- Every hour it starts again each listing and report that waits: for the day's cap, a review that could not run, a run that failed, or the agreement.
  After the agreement check finishes, on any pull request, it starts only a listing that passed and waited for the agreement.
- Each night it marks a listing `withdrawn` with the reason `gone` when its repository is gone or private,
  or a fresh clone no longer holds its newest commit,
  and makes `index.json` again from the listing files.

## Release environments

At the destination,
configure branch rules allowing only `main` on `desktop-release`,
`mac-installer-signing`,
`ios-release` and `registry-review`,
and on `windows-signing` if Windows signing is enabled.
Do not add a tag rule or a bypass for ordinary branch checks.
Place credentials in the environment of their consumers, not in repository- or organization-wide secret stores accessible from the destination:

| Environment | Credentials |
| --- | --- |
| `desktop-release` | Developer ID certificate and password, App Store Connect values for notarization and the phone gate, download-storage credentials and Homebrew tokens |
| `mac-installer-signing` | Developer ID certificate and password and the App Store Connect values used by signed installer verification |
| `ios-release` | App Store Connect values used for TestFlight readiness, upload, availability and external testing |
| `registry-review` | The Claude plan token, `CLAUDE_CODE_OAUTH_TOKEN`, of the registry's review ("The registry") |

The signed installer workflow (`mac-installer.yml`) declares no credentials, and `release.yml` and `verify.yml` call it with `secrets: inherit`: a called workflow reads its job environment's credentials only when its caller hands its secrets on.
The old private project retains its existing secrets and release routes until cutover; its signed installer checks read the same `mac-installer-signing` environment.
On the public project, desktop release rehearsals use the main workflow and publish nothing.
A fresh manual signed installer verification on the public project uses the exact commit of its main dispatch, not a caller-selected branch.
An affected alpha runs the signed installer check before upload using merged release code selected by the protected release workflow.
Reusing an existing verified signed artifact does not invoke the signing build.
Before exposure, rehearse with the actual destination environments and verify signed installers, update feeds, both Homebrew taps and phone release continuity through their authorized checks.
Do not change signing keys or publish a release just to test a workflow change.

## Repository security controls

Enable dependency graph and Dependabot alerts on the destination before visibility changes, and read each back.
GitHub refuses secret scanning and push protection while the repository is private, so turn both on right after the visibility change and read them back.
A scan is not credential clearance; review findings privately and rotate any exposed credential through its owner.
Apply any settings changes only with the repository owner's approval.

### New security alerts

A daily Automation rule, "Daily security alert check", runs every day at 6:00 AM America/Los_Angeles on the project.
The first mate reads the repository's open Dependabot alerts, newest first, through the GitHub sign-in.
Reading alerts needs no approval card.
GitHub's own security updates stay off and the repository has no `dependabot.yml`, so no GitHub-opened fix pull request competes with the crew.

Fix tasks go through the swept batch like any change, never as a pull request merged alone:

1. The first mate starts one fix task, branch `heygm/fix-security-alerts`, for alerts no open task names.
   If an open fix task has not pushed yet, it steers that task instead.
   Only one fix task is open at a time.
2. Every severity runs on the same daily cadence.
3. The fix takes the first patched version inside the allowed range.
   For a transitive package it adds a scoped override in `pnpm-workspace.yaml`, since Dependabot cannot pin transitive packages.
   A major bump goes to its own task.
4. Alerts in the two iOS `Package.resolved` files are fixed in the same task; the phone check runs on request.
5. Development-only alerts are fixed too.
6. The crew never dismisses an alert.
   An alert with no safe fix goes on the fix task's card for the captain to decide.
7. The change adds a release-note exclusion, because dependency upgrades are internal work, and runs at Default care.

Merging: a fix merges on its own once all checks pass, unless the change affects actual product behavior; then it asks the captain first.
The first mate sets that task's autonomy on and cites the standing direction.
The rule changes no GitHub setting.

#### Electron patch releases

Dependabot raises no alert when Electron ships a patch release carrying Chromium or V8 security backports, so the same daily run also compares Electron itself.

1. It reads the `electron` version in `package.json` on `main`, an exact version such as `43.8.7`.
2. It lists Electron's release tags of that major through the GitHub sign-in (`GET /repos/electron/electron/git/matching-refs/tags/v43.`).
   Every stable Electron release is tagged there and published to npm under the same version; the first mate reaches GitHub, not npm.
3. It keeps the stable tags, skipping `-alpha`, `-beta` and `-nightly`, and takes the highest by numeric minor and patch.
4. When `package.json` is behind that version and no open task already updates Electron, it files one task, branch `heygm/update-electron`, to move Electron to it.
   When an open Electron update task has not pushed yet, it steers that task to the newer version instead.

The Electron update is its own task, never folded into the security alert fix, because a new `electron` version changes the shipped app and runs the signed installer check (`docs/alpha.md`, `signedInstallerChanges`).
It runs at Default care and asks the captain before merging, since it changes the app every person runs.
A new major is a separate decision and is never started from this check.
