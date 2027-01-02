# The work built on an answer is a fact the GM reads

The investigation of why an earlier task duplicated an earlier task and why an earlier task sat idle; the person chose "Approve and build" on "Use the same task facts everywhere".
An earlier task had built an answer and merged its pull request, but neither the context index nor a read of an earlier task named closed work standing on it, so the GM filed the same build again as an earlier task.
The reminder's check of whether the GM had acted on a request read only live tasks, so a successor that had closed stopped counting as its act.

What the GM is now told:

- A by-key `tasks` read carries `built_on_by`: every task whose basis names the read task, by key or id, open, done or dropped, with its status, closing reason, short outcome and change.
- A report wake and an `idle-asked` reminder name the same work after "Work built on this task, open or closed:".
- HANDOFF's gm rule before a start now covers filing too: the GM reconciles the built-on work its wake or by-key read names, closed work included; covered work gets no start, second filing, spawn or basis change, and the GM steers the asker to the owning task.

Homes: the field is the by-key read's, the list is the two wakes', and the rule is HANDOFF's; none is said twice.
The rewritten HANDOFF sentence costs about 8 tokens more than the one it replaces, and the fixed context stays inside its boundary (`tests/gm-fixed-context.test.ts`).
The host adds no status, timer, refusal or matcher: whether the named work covers a request stays the GM's judgment.
