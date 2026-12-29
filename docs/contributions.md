# Outside contributions

`CONTRIBUTING.md` holds the rules people read.
This page holds what enforces them, the settings only the owner can turn on, and where the rules come from.

## What enforces each rule

| Part | What it does |
| --- | --- |
| `.github/CODEOWNERS` | Names the owner as the reviewer of every file. |
| `.github/workflows/contribution-rules.yml` | Runs main's copy of `scripts/contribution/rules.mjs`. It reads a pull request as data and never runs its code. |
| `.github/workflows/checks.yml` | Runs the change's code: types, `pnpm check`, build on Linux and on Windows, unit and integration tests, the slower tests a change touches (`scripts/affected-probes.ts`), every main screen and two journeys in the real window, the change file (`docs/releases.md`), and `scripts/contribution/prove-tests.mjs`. A change with more than 80 test files is proven in parts: every part must pass, and at least one must fail without the change. |
| `.github/rulesets/main.json` | The rule for the main branch, ready to import. It does nothing until the owner imports it. |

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

1. **Let "Contribution rules" start.**
   Since 2 December 2026 GitHub [blocks](https://github.blog/changelog/2026-11-02-pull_request_target-blocked-by-default-december-2/) the `pull_request_target` event on public projects until the owner allows it.
   Settings, Actions, Policies, make a new policy.
   Target only the workflow file `.github/workflows/contribution-rules.yml`, allow only the event `pull_request_target`, and set it to Active.
   Do not target all workflows: that would stop "Checks".
   This is safe here because that file never downloads or runs a pull request's code and holds no secret.
   Until it is on, each pull request shows "Contribution rules" as failed to start.
2. **Protect main.**
   Settings, Rules, Rulesets, New ruleset, Import a ruleset.
   Pick `.github/rulesets/main.json`, read it, then Create.
3. **Hold strangers' runs.**
   Settings, Actions, General.
   Under "Approval for running fork pull request workflows from contributors" pick "Require approval for all external contributors".
   Save.
4. **Keep robots weak.**
   On the same page, under "Workflow permissions", pick the read-only choice and untick "Allow GitHub Actions to create and approve pull requests".
   Save.
5. **Limit floods.**
   Settings, Moderation options, Interaction limits.
   Under "Pull request limits" pick 1 or 2.
6. **Take private reports.**
   Settings, Security, turn on "Private vulnerability reporting".
7. **Never give a stranger write access.**
   Anyone with it can push branches here, and their runs then wait for nobody.

### What the main rule changes

| | Before | After |
| --- | --- | --- |
| A stranger | Cannot merge | Cannot merge |
| Someone given write access later | Can merge alone | Needs the owner's approval and green checks |
| The owner, and agents that work as the owner | Can push straight to main | Must use a pull request, and may merge it without a review |
| Force pushes to main and deleting it | Possible | Blocked |
| The release job | Writes the version and changelog to main | Cannot, and says so (`docs/releases.md`, "If main takes only pull requests") |

GitHub never lets people approve their own pull request.
So the owner is on the rule's bypass list, for pull requests only.
Without that, the owner could merge nothing.
A bypass also skips red checks, so the owner looks at the checks before merging.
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
