# The app stopping a helper's program that opened the microphone wakes its helper

From an earlier task's finding: macOS gives the microphone to HeyGM as a whole, so any program a helper ran could record on the yes a person gave for dictation and calls.
The person chose "HeyGM itself, with a watch on the studio's programs" for the camera, and the microphone follows it.

What a helper is now told:

- A new helper wake, `capture-stopped`: when the app stops a task's program for opening the microphone, or for asking macOS for it, the helper hears once per stop which computer, which program and why, that running it again ends the same way, and to use a recorded file, or in Chromium its made-up microphone, instead.

Home: the wake's words, `JOB_WORDS` in `src/core/orchestrator/jobWakes.ts`.
The GM's prompt, tools and wakes are unchanged, so its fixed context does not grow.
The host reads only typed facts: the device macOS's log names, the program's process and the task that started it.
