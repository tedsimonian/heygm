# Work names every message it answers, and a mid-turn relay says its card is still coming

An earlier task traced a duplicate answer card, and the person chose to start its fix.
The GM answered a question on its own card, then started a task for that question and its correction while naming only the correction, and closed its card.
The question was left with no work running, so the app asked for an answer once more and the GM showed a second card.
A helper's relay (`needs_gm`) then woke the GM 20 seconds before the helper showed its own card, and the GM rewrote its second card with the helper's finding ahead of the helper's card.

What the GM is now told:

- `spawn_helper`'s and `create_task`'s `ask_id` take a list, as `emit_card`'s does: the open_asks ids of every message the work answers, such as a question and its correction. Each named message counts the work as running for it. The other tools keep one id.
- A report wake sent when a relay is made, while its helper's turn goes on, says so, and when no card of the helper's is on the person's screen yet, that its card is still coming. The rule this fact serves is already in the core ("Act on helper reports, not relay them"), so it is not said again.

Considered and not built: refusing a GM card that names a running task whose helper has shown no card yet. The app's answer check asks the GM for a holding answer on exactly such a task, so the refusal would block that answer; with work counted for every message it names, the forced answer this case needed no longer comes.

Homes: the list's rule is `spawn_helper`'s and `create_task`'s `ask_id` parameter; the mid-turn fact is the report wake.
The GM's fixed context grows by about sixty tokens for the two parameter descriptions.
