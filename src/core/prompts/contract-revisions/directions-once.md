# Directions arrive once, and again on change

From an audit of the studio's conversations that found the standing-directions block repeated on every helper turn; the person picked "Send a helper its directions once, and again only when they change".

A helper's conversation is now told its project's standing directions on its first turn, and again only when the set changes, the conversation folds or starts over, or the turn that carried them was never read.
The GM's context already carried them once and then only what changed.

What the GM is now told:

- The knowledge tool's description says directions arrive whole once, and again on change, where it said they arrive whole on every turn.
  The sentence grows by two words, about three tokens of the fixed context (`tests/gm-fixed-context.test.ts`).

Home: the knowledge tool's description, shared by the GM and every helper.
