# Trim the GM core of fields its seat cannot use

The GM core read 55 tokens over its budget (21,875 against 21,820): the trim before this one left 26 tokens of room, and tool text added beside it used them.
The GM is no longer served two passages about steps its cards cannot declare, four parameter texts stop repeating what a wake or a hand-off already says, and one situational rule moved to the delivery guide.
The core now reads 21,668 tokens, 152 under its budget, about 207 fewer than before.
The helper prompt and both budgets are unchanged.

Served sentences removed or altered (`node scripts/served-sentences.ts`), all in the GM's tools:

1. `emit_card` · `required_actions`, the step fields (listed as five fragments, since each `?` ends one)
   - Before: "…, optional site (…), and on a plan card's step only, when? {question, values}, waits_for? and moment? tag with moment_tag? as a part's."
   - After: "…, and optional site (…)."
   - Mark: dropped for the GM: "on a plan card's step only, when? {question, values}, waits_for? and moment? tag with moment_tag? as a part's". Its `emit_card` takes no `parts`, so it never shows a plan card that declares steps, and the host refuses those fields on its cards. A helper is still served the sentence word for word.
2. `emit_card` · `required_actions`, the plan card and `now`
   - Before: "A plan card declares its steps only the person can give the same way, which wait for approval, not a merge; a helper's step with now: true on a card without a merge goes up on its own card at once instead, such as an administrator command a look needs before any approval."
   - Mark: dropped for the GM. Both halves are a helper's: its plan card and its `now: true`, which the host does not read on a GM's card. The sentence that is the GM's stays: "The GM may declare immediately required actions on a non-merge card." A helper is still served the whole.
3. `create_task` · `doer`
   - Before: "…hands it to you and no helper starts on it; close it with settle_task done, why finished, with evidence, or update_task drop with a reason."
   - After: "…hands it to you and no helper starts on it."
   - Mark: moved to the hand-off that brings the work, which already said it: "Do it with your own tools, then close it with settle_task done, why finished, with evidence of what you changed and what shows it, and a closing sentence naming it; drop it with update_task drop and a reason when other work covers it." (`GM_TASK_CLOSE_WORDS`, in the hand-off wake, the start's answer and the context row).
4. `update_task` · `refusal`
   - Before: "Holds that account, so no new studio work starts there and studio work already on it waits, until the person resumes it on the card that quotes them, except the account you run on; never pauses a sign-in."
   - After: "What it holds: the delivery guide."
   - Mark: moved to the delivery guide, word for word after its opening: "update_task refusal, the provider's words quoted with unstick move, holds that account, so no new studio work starts there and studio work already on it waits, until the person resumes it on the card that quotes them, except the account you run on; never pauses a sign-in." When to pass it, and that it quotes the provider, stay in the parameter.
5. `correction_case` · `secondReach`
   - Before: "On offer, another reach for a second Keep button, which saves the same wording there."
   - After: "On offer, a second Keep button's reach, same wording."
   - Mark: kept.
6. `correction_case` · `directionId`
   - Before: "On offer, the kept direction from inspect's keptDirections whose wording this replaces, instead of adding a second rule beside it."
   - After: "On offer, the kept direction from inspect's keptDirections this rewords."
   - Mark: moved, the cut words only, to the correction-review wake, which already said them: "offer its whole new wording with that directionId and expectedRevision, on the same card, instead of a second rule beside it".
7. `correction_case` · `untilTask`
   - Before: "On offer, the key of the open task whose finish retires the rule: the build, or a waiting task assigned to you that waits for its release or another event."
   - After: "On offer, the key of the open task whose finish retires the rule."
   - Mark: moved, the cut words only, to the same wake, which already said which task to name: "Name the build itself only when its merge is when its effect reaches the person. When that is a release or another event, first file create_task side_effect true, doer gm, …; name that task".

Homes: the account hold's effects live in the delivery guide (`DELIVERY_GUIDE`, `src/core/prompts/gmGuides.ts`); every other rule keeps the home it already had.
