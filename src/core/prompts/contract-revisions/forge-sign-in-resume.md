# The GM hears when a forge sign-in finishes or resumes a setup

Issue #613 (reproduced in an earlier task): when a project-setup clone failed because the host was not signed in, the person's click on the GM's "Sign in to GitHub" card opened Settings -> Integrations and signed in, but nothing retried the clone and nothing woke the GM.

Two wakes now close that loop:
- `project-setup` (existing wake): when a project-setup clone fails with `Not signed in to <host>`, the host keeps the offer (with the person's chosen settings and `work`) in memory until that host's sign-in reaches `ok` or renews, then drops any entry already added another way and retries the rest at most once, sending a follow-up `project-setup` wake with the retry's outcome (`added`, `already`, `failed`, or `batch`).
- `forge-sign-in` (new `[gm-op]` wake in `src/core/orchestrator/personWakes.ts`): when a gm card's `open` effect with `signIn` targets a forge host and that host's sign-in reaches `ok` or renews without a waiting project setup already resuming for that host, the GM hears once which host finished signing in and which card and action started it, so it can continue from where that card left off.

The prompt and tools are unchanged, so the fixed context does not grow.

The ledger entry that comes with it:

Forge sign-in resume. A failed not-signed-in project-setup clone is retried once when that host's sign-in becomes ready (unless already added another way, declined, or superseded) and sends a follow-up project-setup wake; any other forge sign-in started from a gm card's open effect wakes the GM once with a forge-sign-in wake.
