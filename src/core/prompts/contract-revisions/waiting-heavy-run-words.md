# A job whose heavy run still waits in its line is not called running

Outside issue #516, reproduced in an earlier task: a heavy install waiting in its computer's line for memory was called running in its helper's check-back reminders and in the GM's studio line, though the line held it waiting for over an hour.
The words now read the task's heavy-run line beside its oldest shell or client job (`studioJob`, `jobWakes.ts`).
While the run that job declared waits in its line, the GM's studio line says `job: waiting in line since <time>: <command>` and `studio_status` says `job: waiting in line <duration>: <command>`, in place of `running`; a job whose run was admitted, or that declared none, reads `running` as before.
The helper's `timed-wait-over` steer and `check-back-ask` say the job has not started yet, how long its heavy run has waited in which computer's line, how many runs wait ahead and what it starts once, and the steer asks the helper to stop it if it no longer needs it in place of judging its progress; their facts carry `waiting` for it.
The two-hour job bound's wake is unchanged: it already does not come while a run of the task waits in its line (`quiet-line-wakes.md`).
Its homes are the studio line, `studio_status`, and the `timed-wait-over` and `check-back-ask` wakes. The fixed context is unchanged, since the words appear only while a run waits.
