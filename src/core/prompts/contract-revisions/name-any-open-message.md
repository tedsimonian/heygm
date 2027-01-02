# The GM names any open message on the work that serves it

The investigation of a notice that said the GM had not answered a message its helper's card had answered; the person chose "Approve and build" with direction "Accept any open question by name", "withdraw" for a notice an answering card follows, and "yes" for the close fact.
The GM had named the message twice, from the step that handled the person's click and from a later one, and `ask_id` refused both times because it accepted only a message the current step's input carried in.

What the GM is now told:

- `ask_id` names the open message the action serves in any step, and the GM names it on work that comes from a click on its card or a report on its work.
  The host accepts any open message a finished reply has read, a notice-up one included; it refuses a message still waiting for its own step, and one that has ended, with a reason saying it ended.
- `close_card`'s answer adds one line when the close leaves an open message with no answering card up and no work running for it, naming the message by id and its words.
  It is a fact, never a refusal.

Homes: the naming rule is `ask_id`'s description, shared by every attributing tool; the close fact is `close_card`'s answer.
The description is rewritten at its old length, since it repeats on each attributing tool's parameters and the fixed context sits at its boundary (`tests/gm-fixed-context.test.ts`); "even in a person turn" gave way to "if unrelated".
Which message the work serves stays the GM's judgment: the host checks only that the message is open and was read.
