# The premium level reads On demand

The level a person asks for by name, saved as `premium`, now reads On demand wherever a person sees it: the Models board, the task record's model menu and Difficulty badge, held tasks, the GM model's description, and every translation.
The GM's words have to match the screen, so its served text names the new word.

What the GM is now told:

- Its models list heads that level `premium (On demand)`, as it heads `high (Hard)` (`levelForGm`), where it used to read `premium` alone.
- spawn_helper's `intelligence` rule maps `premium` to On demand where it mapped it to Premium.
- spawn_helper's `premium_ask` rule counts an ask for "an on demand (premium) model" in words, and names the hold's action "Try an on demand model".
- The escalation pointer in the core and the escalation guide name that action "Try an on demand model".
- studio_status's hold ways label that action "Try an on demand model".

What a helper reads: the programs runbook tells it to say premium as On demand to the person.

The tools still take the saved values (`premium`, `premium_ask`, `bucket:premium`); only words change.
The fixed context grows by about ten tokens.

Served sentences removed or altered (`node scripts/served-sentences.ts`), each marked kept, since each says all it did with the new word:

1. prompt: "- Escalation is the user's move: read the escalation guide when the user rejects a result in their own words or clicks "Try a premium model" or "Try a stronger model", and before a card on a hold." Kept, naming "Try an on demand model".
2. tool spawn_helper · shape: "To the person a level is its difficulty: high Hard, medium Normal, low Simple, premium Premium." Kept, ending "premium On demand."
3. tool spawn_helper · shape: "premium_ask: True only when the user asked for premium or the best model in words, or clicked your "Try a premium model" action." Kept, reading "an on demand (premium) model" and "Try an on demand model".
