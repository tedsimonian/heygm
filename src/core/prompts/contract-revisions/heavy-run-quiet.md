# A quiet heavy run wakes its helper

The person's "Least-held first and the stuck-run wake, start now".
One task's runs filled a computer's heavy-run line for hours while other tasks waited, and nothing told the runs' owner when one of them sat idle.

What a helper is now told:

- A new helper wake, `heavy-run-quiet`: when its running heavy run has used almost no processor for 10 minutes while another run waits in that line, the helper hears once per run which computer, the run's hold, what it declared, how long it has been quiet and has run, and how many runs wait, with the command to cancel it if its program is stuck and the words that the app stopped nothing.

Home: the wake's words, `JOB_WORDS` in `src/core/orchestrator/jobWakes.ts`.
The GM's prompt, tools and wakes are unchanged, so its fixed context does not grow.
The host reads only typed facts: the line's measured processor time per run, the waiting runs in the same line, and whether the task is open.
