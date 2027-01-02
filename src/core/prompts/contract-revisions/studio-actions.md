# Studio actions and the organization's approval modes

An administrator's policy may now limit how much the studio does without a person's yes (`allowedApprovalModes`) and give Claude's reviewer its rules (`autoReview`), and everyone gets a Studio actions setting, Full access by default.
This came from the enterprise controls plan's part approval-modes-policy, under the person's answer "Everyone gets a Studio actions setting, Full access by default".

What changed for the GM:

- A new catalog line, `studio-actions`, sets the person's pick on their ask: `full`, `auto` or `ask`. Its current value names the pick, the modes the policy allows and the mode the studio runs in; the home refuses a mode the policy does not allow, naming the organization.
- Outside Full access only Claude's client runs helpers: routing leaves every other model out, and a task with no Claude model to take it waits with words naming Studio actions (`placeStudioActionsWait`), as a spent allowance waits.
- A helper's turn that stops because Studio actions is Ask first reads `permission_mode:ask_first` and its own feed words, never Claude Code's policy words or its bypass card.
- A computer that runs work without the change is refused a helper outside Full access or under review rules, as any computer that must update first.

Homes: the catalog line in `src/shared/studioActionsActions.ts`, the wait in `src/shared/placement.ts`, and the refusal words in `src/shared/plainProblem.ts`.
The fixed context grows by the catalog line, about 70 tokens (characters / 4).

A helper's instructions, outside the GM's contract, also gain one line naming the mode when it is not Full access (`studioApprovalNote`).
