# Outside contributions

`CONTRIBUTING.md` holds the rules people read.
This page holds what enforces them, the settings only the owner can change, and where the rules come from.

## What enforces each rule

| Part | What it does |
| --- | --- |
| `.github/CODEOWNERS` | Names the owner as the reviewer of every file. |
| `.github/workflows/contribution-rules.yml` | Runs main's copy of `scripts/contribution/rules.mjs`. It reads a pull request as data and never runs its code. |
| `.github/workflows/checks.yml` | Runs the change's code: types, `pnpm check`, build on Linux and on Windows, older saved work on a Mac, unit and integration tests, the slower tests a change touches (`scripts/affected-probes.ts`), every main screen and two journeys in the real window, the change file (`docs/releases.md`), and `scripts/contribution/prove-tests.mjs`. A change with more than 80 test files is proven in parts: every part must pass, and at least one must fail without the change. |
| `.github/rulesets/main.json` | The rule for the main branch. GitHub holds the copy that counts; this one is its record, ready to import again. |
| `.github/rulesets/version-tags.json` | The rule that no version tag, such as `v0.2.0-beta.9`, is ever moved or deleted. |

## Keeping a stranger's code harmless

- The job that runs a stranger's code has no secret and a token that can only read.
- The job that can be trusted never downloads the pull request.
- No step puts a title, a name or a description inside a command.
  They arrive as variables.
- `tests/contribution-rules.test.ts` fails when a change breaks one of these.
- A stranger's pull request can change what `checks.yml` runs, since GitHub uses the pull request's own copy.
  So a green "All checks" counts only beside a green "Contribution rules", which refuses changes to `.github/`.
- A change to `package.json`, the lockfile or a test helper can still change what runs.
  The "Contribution rules" page lists those files first for the owner.

## The settings only the owner can change

They are on GitHub, not in this repository, so this list is their record.
Change a setting there and its line here together.

| Setting | Set to | Where |
| --- | --- | --- |
| "Contribution rules" may start | An Actions policy for `.github/workflows/contribution-rules.yml` alone, with only the event `pull_request_target` | Settings, Actions, Policies |
| The rule for main | `.github/rulesets/main.json` | Settings, Rules, Rulesets |
| The rule for version tags | `.github/rulesets/version-tags.json` | Settings, Rules, Rulesets |
| Strangers' runs | "Require approval for all external contributors" | Settings, Actions, General |
| What a job may do | Read only, and no job may open or approve a pull request | Settings, Actions, General, "Workflow permissions" |
| Open pull requests for each stranger | 1; drafts do not count | Settings, Moderation, Interaction limits |
| Private reports | On, for security problems (`SECURITY.md`) and for how people behave (`CODE_OF_CONDUCT.md`) | Settings, Advanced Security |
| Warnings about packages with known holes or harmful code | On, with no automatic pull requests | Settings, Advanced Security |
| Keys in the code | Found, and stopped before a push | Settings, Advanced Security |
| Code scanning | CodeQL's default setup | Settings, Advanced Security |
| "Update branch" and auto-merge | Offered on each pull request | Settings, General |
| Merged branches | Deleted by GitHub after the merge | Settings, General |
| Releases | A new release's files and tag are locked once it is out; older releases stay as they were | Settings, General |
| People with write access | None but the owner | Settings, Collaborators |

- Since 2 December 2026 GitHub [blocks](https://github.blog/changelog/2026-11-02-pull_request_target-blocked-by-default-december-2/) `pull_request_target` on public projects until the owner allows it.
  The policy is safe because that file never downloads or runs a pull request's code and holds no secret.
  Never let it cover all workflows: that would stop "Checks".
- Dependabot opens no pull requests here, because "Contribution rules" refuses a robot's.
  Read its warnings under Security and quality, and update the package in an ordinary pull request.
- Anyone with write access can push branches here, and their runs then wait for nobody.

### What the main rule does

| | What happens |
| --- | --- |
| A stranger | Cannot merge |
| The owner, and agents that work as the owner | Use a pull request, and merge it once "Contribution rules" and "All checks" are green and every conversation is resolved |
| A push straight to main, a force push, deleting main | Blocked for everyone |
| The release job | Makes the release, and cannot write the changelog to main (`docs/releases.md`, "If main takes only pull requests") |

The rule asks for no approval, because GitHub never lets people approve their own pull request and the owner is alone.
Nobody is on its bypass list, so a red check stops the owner's merge too.
A pull request need not hold main's newest commit: main runs every check again after the merge, and a release waits for them.
Before anyone else gets write access, set "Required approvals" to 1, tick "Require review from Code Owners", and put the repository admin on the bypass list for pull requests only.
If the rule gets in the way, open it, set it to Disabled, and save.

## Accepting an issue

Add the `accepted` label.
Only people with a role on the project can add labels, so a stranger cannot accept their own issue.
The rules check runs again when the pull request's description is edited or new code is pushed.

## Before allowing a stranger's checks to run

1. Read the files listed under "Owner: read these first" on the "Contribution rules" page.
2. Look for code that downloads something, reads variables or hides text.
3. Then press "Approve workflows to run".
   A new push asks again.

## Where these rules come from

| Rule | Who does it |
| --- | --- |
| Ask first, code later | [Gemini CLI](https://github.com/google-gemini/gemini-cli/blob/main/CONTRIBUTING.md) closes pull requests with no issue. [Pi](https://github.com/badlogic/pi-mono/blob/main/CONTRIBUTING.md) and [Ghostty](https://github.com/ghostty-org/ghostty/blob/main/CONTRIBUTING.md) close those from people they have not approved. |
| Understand every line, with or without AI | [Ghostty](https://github.com/ghostty-org/ghostty/blob/main/AI_POLICY.md), [LLVM](https://github.com/llvm/llvm-project/blob/main/llvm/docs/AIToolPolicy.md), [Electron](https://github.com/electron/governance/blob/main/policy/ai.md) |
| A person writes the description, and no agent sends work alone | [Godot](https://github.com/godotengine/godot/blob/master/CONTRIBUTING.md), [LLVM](https://github.com/llvm/llvm-project/blob/main/llvm/docs/AIToolPolicy.md) |
| Skills need measured results before and after | [Superpowers' pull request form](https://github.com/obra/superpowers/blob/main/.github/PULL_REQUEST_TEMPLATE.md) |
| A fix's test must fail before and pass after | [SWE-bench](https://arxiv.org/abs/2310.06770) grades fixes this way. |
| At most 1,000 lines | [Google's review guide](https://github.com/google/eng-practices/blob/master/review/developer/small-cls.md) calls 1,000 lines usually too large. |
| Strangers' code gets no secrets | [GitHub's security guide](https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target) |
| The race's pass marks | `scripts/bench/race/README.md` |

[OpenAI's Codex](https://github.com/openai/codex/blob/main/docs/contributing.md) goes further and takes no outside code at all, only issues.
Settings, General, Pull requests, "Collaborators only" does the same here if the pull requests ever become too many.
