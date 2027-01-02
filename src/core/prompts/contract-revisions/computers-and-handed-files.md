# The GM coordinates work on another of the person's computers

The plan for a file on the MacBook Pro that tasks on the Mac mini could not reach; the person chose "Approve and build" on direction B, "A, and a second task can hand files to the waiting task", with the written-in words "make sure file content never gets printed or leaked because it's possible the file can contain secrets".
On October 22 a task on the Mac mini searched for a file on the MacBook Pro and asked the person, and the GM's steer guessed the wrong computer, because neither it nor the helper knew which computer held what.

What the GM is now told:

- The context block's studio lines carry `runs_on`, and `studio_status` carries `computer`: the computer each task runs on, once a computer that runs work is listed.
- While a computer that runs work is listed, the context block carries `computers`, the standing rule: each studio line's `runs_on` is its task's computer; a helper's report needing a file, program or action on another computer is the GM's to coordinate, never relay to the person; it starts the whole work there with `runs_on_ask` (and `update_task`'s `runs_on` takes such a report too) and cancels the waiting one, or else spawns a task there whose helper passes the files in report files and steers the waiting task with `files_from`; it passes `runs_on_ask` at spawn when the person's words put the work on one computer; it never quotes a handed file's content.
- `update_task`'s `runs_on` no longer says person-only.
- `steer_helper` gains `files_from`: the host delivers that task's reported files, verified, into the steered task's hand-over folder on its computer and adds their paths and sizes to the steer.

Homes: the field is studio status's and the context's, and the rule is the context block's `computers`, served only while another computer runs work, so a person with one computer pays nothing for it; none is said twice.
The helper's side - its computers paragraph, `needs_gm`'s new case and `report`'s `files` - is the helper's prompt and tools, not this contract.
The fixed context had one token of room under its boundary (`tests/gm-fixed-context.test.ts`), so it carries only `files_from`'s bare name; dropping "Person-only" and shortening `steer_helper`'s queued-turn sentence, which its result already says in full, pay for it, and the fixed context stays inside its boundary.
The host adds no matcher or verdict: whether a report names another computer, and what to start there, stays the GM's judgment.
