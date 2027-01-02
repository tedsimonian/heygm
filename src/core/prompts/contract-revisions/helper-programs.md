# A helper starts a program; the GM writes no script

The plan "allow helpers to dynamically initiate a program when needed"; the person chose "Approve and build" and added that the GM should not write a program's script and hand it to a helper just to start it, but nudge the helper to use `start_program` and let it work out the rest.
The person's answers: the helper's task always waits on its program, the GM's own filing is retired in the same change, and the bound and the end reach the helper first, then the GM.

What the GM is now told:

- `create_task` no longer takes `program`; `update_task program_bound` stays for a held program the person raises on the GM's turn.
- The Programs guide sends "use a workflow", a loop to a stop condition, an audit, deep research and a migration of each item to one helper in the project with a constraint like "use start_program to do this", and says never to write the script.
- The served sequences guide's routing line now says a programs ask goes to one helper.
- The `program-bound` wake reaches the GM only for a program no helper waits on, and says the bound was reached rather than proposed by the GM.
- The `program-ended` wake reaches the GM only for a program no active helper waits on; otherwise the helper's report says the outcome.
- A helper's report names the programs it started that turn.
- A helper's report also names each finished program it started that returned a branch, with the branch part's key to name in `branch_from`, since shipping it stays the GM's.

Homes: the routing rule is the Programs guide's, the dialect and shapes are the Programs studio skill's (outside the GM's fixed context), and the wakes are their renderers'; none is said twice.
The guide is shorter than the one it replaces, so the GM's fixed context shrinks (`tests/gm-fixed-context.test.ts`).
The host adds no verdict: the helper judges the script, the bound and when to ask the person.
