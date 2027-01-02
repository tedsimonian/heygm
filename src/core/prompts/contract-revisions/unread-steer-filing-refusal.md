# Refuse unnamed filing beside an unread mid-turn steer

An earlier task traced a wrong You asked line on an earlier task to a GM turn woken by a helper's report while a person's reply was accepted as a mid-turn steer that the session had not yet marked read.
When `spawn_helper` omitted both `ask_id` and `origin`, the host saw no current read message and silently saved the turn's one read report as the new task's origin, leaving the steered reply unattached.
The person chose "Start the fix" on an earlier task's card, and this change builds on that spec.

What changed for the GM:

- A `spawn_helper` or `create_task` call that gives neither `ask_id` nor `origin`, while the running turn holds at least one person message accepted as a mid-turn steer that has not yet been marked read beside any read report, card choice or automation run, is refused (`steerBesideSourceRefusal` in `withAskAttribution`).
- The refusal names each unread steered message id and each read source by a name `origin` accepts, and reminds the GM to pass `ask_id` (or `""` if unrelated) or `origin`.
- Passing an explicit empty `ask_id` (`""`) still declares work unrelated to the person's message and is not refused by this check.

Homes: `steerBesideSourceRefusal` in `withAskAttribution`, which is the one home of the rule it states.
No prompt text or tool description changed: fixed context grows by 0 tokens, and no served sentence was removed or altered.
