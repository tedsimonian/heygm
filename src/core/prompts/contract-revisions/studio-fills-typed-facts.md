# The app fills the typed facts it holds instead of refusing a helper

The person's pick "Start now: serve the full tool names and fill the three typed facts".
In one day 44 of the studio's calls to the app's own tools were refused, and 25 of those refusals named an answer the app already held.

What the studio is now told and answered:

- A Claude helper's backend note names its output tools as the client serves them (`mcp__heygm__report` and the rest) and says that every short name in its instructions is called as `mcp__heygm__<name>`.
- A report whose `waiting_on_person` names a card of the helper's own that is already closed, while no card of its is open, is taken with no card named, and its receipt says so; with a card of its open, or a name that is no card of its own, it is still refused with the open cards' full ids.
- A saved-story merge card whose `risk` or `required_actions` repeats its saved revision exactly is shown from that revision, and the answer says the copy was left out; a copy that differs or does not read, a `body` or `body_file`, browser controls and any other action set are still refused. A computer that runs work sends such a copy only to a home that lists `story-fact-copies` (`src/shared/contract-changes/`), and otherwise refuses as before.

Homes: the note is the Claude helper's backend note; the two fills are the host's, which reads only typed facts it holds.
The person's later words, "we should not take any guesses here", keep every fill to a fact with one possible answer.
Judgments stay refusals, and so does a revision's reply that names no person message: which message it answers, or whether it is a progress note, is the helper's to say, so the app does not guess it.
The GM's contract is unchanged; a Claude helper's fixed context grows by about sixty tokens.
