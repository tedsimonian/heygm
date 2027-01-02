# The system holding or stopping a helper's program wakes its helper

A plan for outside request #480, part 2, the person's "Hold them at a ceiling; stop one only if holding fails".
On a Linux computer one task's programs used up memory and swap until the system stopped the app; programs now run in groups under one memory ceiling, and nothing told a helper when the system held or stopped its programs there.

What a helper is now told:

- A new helper wake, `studio-memory`: when the system slows the task's programs at the memory ceiling every task's programs share on that computer, or stops one of them when memory runs out, the helper hears once per event which computer, which program, how much memory it or its task's programs used and the ceiling, with the words that the app stopped nothing.

Home: the wake's words, `JOB_WORDS` in `src/core/orchestrator/jobWakes.ts`.
The GM's prompt, tools and wakes are unchanged, so its fixed context does not grow.
The host reads only typed facts: the counters the kernel keeps in each task's group (`memory.events`, `memory.pressure`, `memory.current`) and whether the task is open.
