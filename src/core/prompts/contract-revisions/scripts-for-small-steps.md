# Scripts do the small steps, and answers carry what is asked

The owner's ask, 2027-01-02: any task a script can do is a script's, so a game costs fewer tokens; and the GM's game design knowledge still answers every wish that is vague.
The sizes come from one real game's bill.

**Before and after in one command.**
`heygm-browser-axi compare` plays a page from before the change and the page now the same way, and answers both pictures, where they differ and the card's `views`.
A change's pictures took about five requests and, in three jobs, a server of the helper's own.
Home: the command's own help; the helper's browser line, the small job's prompt and the refusal of a picture the browser did not take name it, about 20, 35 and 20 tokens.

**A whole play in one command.**
`heygm-browser-axi play` runs a helper's script in a hidden page, with real keys, checks and photos.
In a timed race a first version took 100 minutes, 62 of them eight whole plays by hand; seven of those found nothing.
The app refuses a third whole play after a clean one, and presses by hand past 60 in a turn; both refusals name what passes.
Home: the command's own help; the first version's page, the small job's prompt and the helper's browser line name it, about 75, 60 and 25 tokens.

**App actions in short.**
An `app_state` area answers the first sentence of each action's line, its tier, `allowedNow` and a short current value.
The general area goes from about 38,800 characters to about 11,400; the whole rule and the value format are the one-action read's, which now carries the line too.
Home: the `app_state` description, about 8 tokens longer.

**No rules for a run that is not there.**
A reviewer whose builder has no live-validation record reads two sentences on what to answer, in place of about 4,900 characters on judging a run.
A record that arrives later brings the rules in the handoff.
Home: the review brief.

**A vague wish is the GM's.**
The small change box starts a helper at medium with the person's words.
One line more, about 60 tokens, tells it to change nothing and say what is open when the words do not say what to change; a turn that changed nothing goes to the GM.
Home: that task's goal.

**Notices wait.**
`game-notebook-changed` and `editor-changed` start no turn of their own for an idle helper, unless its work may go into the game first.
No words change.

**A small job ends in one command.**
`heygm-change-axi merge-card --finish` takes one short file and commits, shows the card and sends the report.
In the race the notes, commit, card and report of three jobs cost $1.54, five to ten requests each.
Home: the small job's prompt, whose FINISH part is about 250 tokens shorter, and the command's own help.

**A plain job tests with one script.**
One line, about 60 tokens, names `heygm-browser-axi play` where the project has a page or is a Godot game.
A small change in the race took 83 test steps against the plain model's 9.
Home: the plain job's prompt.

**A Godot game plays from one script too.**
`heygm-browser-axi play project.godot --script <file.gd>`, with the same counts.
Home: the command's own help; the first version's page, the small job's prompt and the browser line name it in about 15 tokens each.

**The questions are a list.**
The first version's eight questions, their pictures and their rules are as they were; the helper writes them as a short list and the app writes the form around it.
One option goes from about 390 characters to about 120.
Home: the first version's page, about as long as before.

**Programs that are missing.**
One line, about 25 tokens, only on a computer without Python or Node.js.
Home: the end of a helper's instructions.

## Served sentences altered

- tool `app_state`, "area answers them: schemas, current values, who may act (personAllowed, gmAllowed), long ones left out; action answers one in full": an area now answers "in short", and "action answers one in full, its value format and whole rule, before you change it".
- its call template on commands: the same words.
- the helper's browser line, "run `heygm-browser-axi` to see or use a web page": adds "and `heygm-browser-axi compare index.html` for a page's pictures before and after your change".
- review brief, "With no live-validation record assigned below (null), coverage is missing, the verdict inconclusive and the reason says no live validation was planned for this change": kept, and served alone when that is the case.
