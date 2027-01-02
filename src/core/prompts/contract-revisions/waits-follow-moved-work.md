# Waits follow moved work

Finding 4 of an earlier task (the person's "File it and start now"), built on the person's Approve and build of the plan "Plan: waits that follow moved work and wake at its merge".
An earlier task replaced an earlier task, but the wait an earlier task recorded stayed on an earlier task, so nothing woke it when the replacement's work merged.
Writing a `replaced-by` link now moves the live waits on the old task, and the old task's own waits on live work, to the task that does the work.
`link_tasks`'s description now says replaced-by means "`to` does `from`'s work now" and tells the GM to link it on every move of work to another task (a drop, a takeover, a fresh task), since the move of the waits rides on that link.
Its home is that one tool description.
A helper waiting on the moved work hears the close of the task carrying it, with its pull request and the task whose work it took over, and a helper already told the old task was dropped hears once that the work goes on; neither wake is the GM's.
