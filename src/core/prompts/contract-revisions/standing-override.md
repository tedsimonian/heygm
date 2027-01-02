# Standing override

An accepted plan (direction A1) widens the person's existing override so one reply carries their intent.
The person chose: the GM records it in the turn a helper's report starts, citing the reply; the words reach the holds and the studio's own consent asks; only the person's words take it back; and the GM may record it before any refusal.
`update_task`'s `override` parameter gains `from`, the card id the person's reply sits under or `helper-tab`, and its description now says the GM judges which holds the words pass and may record ahead of a refusal; its one home is that top-level parameter.
The host reads a cited message from the steer that carried it and refuses a card on another task, a card with no reply, or a citation in a scheduled check, in words.
The context block's studio line gains `override`, what the standing override passes and for how long, and `studio_status` carries it with the person's words.
The helper side, outside the GM's contract: the thread-reply preamble and the Helper tab lead say to relay such words with `needs_gm`, a `task-override-changed` notice serves the standing words to the helper's next turn, the brief and the reviewer's brief carry them, and `RIGOR_SAFETY` asks only for what they do not reach.
The longer `override` description costs about 23 tokens of the GM's fixed context, paid back by dropping `start_again`'s and `start_now`'s parameter descriptions, which repeated the tool's own description, so the fixed context stays inside its budget (`tests/gm-fixed-context.test.ts`).
