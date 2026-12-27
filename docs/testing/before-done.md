# Before anything is called done

Repo rule: this is how work on this repository is proved, and no app behavior reads it.

A green test proves only what it asks.
The start screen of Make a game once passed every check while two of its four choices did the same thing, because the journey pressed one choice and asked only whether the next page opened.
So a change to anything a person sees is done only after all of these, on the version to be merged:

1. **Press everything.**
   Open the changed screen in the real window and press every button and choice on it, not one of each kind.
2. **Check the promise.**
   For each, read its words, say what a new person expects, and check that this is what happened.
   Two choices that do the same thing are a bug, and so is a button that asks the person for the very thing it offered to do.
3. **Try it badly.**
   Long text, no text, a wrong file, Back and Escape, keyboard only, the smallest window, and both themes.
4. **Look at it.**
   Take a picture after each press and look at each one beside the design skill (`.claude/skills/heygm-design/readme.md`).
5. **Keep it checked.**
   The journey asserts the result the words promise, for every choice, never only that a page opened.
6. **Say what was not tried.**
   The report names each choice pressed and everything left out, such as Windows, a real sign-in or voice.
   "Everything is tested" is never a report.

Someone other than the builder does steps 1 to 4 once more before the merge.

`tests/e2e/every-screen.spec.ts` is the floor under this and not a stand-in for it: it opens each main screen in both themes and reads it with axe-core against WCAG 2.2 A and AA.
A new screen joins it in the change that adds the screen.
What is already broken stands in its `KNOWN` list, which only gets shorter.
Each pull request runs it in the real window, with the Make a game and Story journeys (`.github/workflows/checks.yml`, the `window` job).
