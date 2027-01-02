# A turn the app stops under twice is held

Part 6 (`crash-breaker`) of an approved plan: a helper turn that took the app down kept running again at every launch, because a cut never spends a try.
Now a task lane whose turn was running at two unexpected ends of the app in a row, or of the computer that runs work it ran on, with no turn ending between, is held like a lane stuck at its provider: its guidance is kept and never attempted until the GM answers.

What the GM is now told:

- A new wake, `crash-held`, goes once per hold (`crashHeldOnce`): the helper and task, that the app or that computer stopped unexpectedly twice in a row while its turn ran, that its turn may be what took it down, that the host keeps its guidance and the other helpers carry on, and the ways that work: `steer_helper`, `update_task` `unstick restart`, and `unstick move` only when another model serves. It counts as idle until answered.
- `update_task`'s `unstick` description now names crash-held tasks beside provider-stuck ones.
- A helper restarted from a crash hold is told why in its restart text (`HelperRestart` `crashed`): the app stopped twice during its earlier turn, and to check what that turn ran before running it again.

Homes: the `crash-held` wake (`OUTAGE_WORDS`), the `unstick` parameter description, and the helper restart text.
The GM's fixed context grows by about 8 tokens in the tool schema.
