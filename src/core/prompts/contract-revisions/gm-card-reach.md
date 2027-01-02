# The GM's cards take live reads, pictures and files

An approved plan, part `gm-card-reach`: the person asked that the GM's cards "pretty much do everything the helper's cards can do".
Until now its `emit_card` had no `reads`, `sql` or `files`, and its body could name no picture, demo, sound, font or data file, since it has no working copy.
This reverses point 7 of a plan, which kept live reads to helper cards.

## What the GM is now served

Its `emit_card` takes three more optional parameters, each a list of strings:

- `reads`: the reads its script may `gm.subscribe` to while the card is open, as a panel manifest names them.
- `sql`: the published views its script may query through the sql read while the card is open.
- `files`: files to save, by absolute path in the evidence folder of a task the card names in `task_id` or `related`, as body pictures are.

No served sentence is removed or altered, and the served prompt is unchanged; telling the GM when to compose a live or picture card belongs to the plan's next part.

Homes: each parameter's description (`CARD_PARAMS.gmReads`, `gmSql` and `gmFiles`, `src/core/prompts/cardContract.ts`).
The rule on which folders a file may come from stays in the host's refusal, which names the folders a card may use (`gmEvidenceFile`, `src/core/pi/cardImages.ts`); the rule on which reads and views exist stays in the refusal of `cardReadsOf`.

Cost: the GM's tool list grows by 454 characters, about 114 tokens on every request (`estimateTokens`, four characters a token).
