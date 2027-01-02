# Call templates say which ids origin takes

An earlier task's Pi GM round found that a GM on commands twice passed the id of the card the person had replied under as a steer's `--origin`, and was refused.
The steer template showed only `--origin "<origin>"`: the field's description is 346 characters, past `TEMPLATE_PLACEHOLDER_MAX` (64), so the template showed its bare name.

What the GM is now told:

- `origin` carries a JSON Schema `title`, "Automation id, clicked card's id or reporting task key", on `create_task` and on every tool whose origin points at create_task's.
- A call template shows a field's title as its placeholder when the description does not fit and the title does, so the templates for `steer`, `spawn`, `create`, `settle` and `update` read `--origin "<Automation id, clicked card's id or reporting task key>"`.
- A GM on typed tools reads the same title beside the description in each tool's parameters.

Its one home is the `origin` parameter (`src/core/orchestrator/askAttribution.ts`).
The GM's fixed context grows by 260 tokens by `tests/gm-fixed-context.test.ts`'s count (21,986 to 22,246), under its hard line of 27,275.
`node scripts/served-sentences.ts` lists the five call template lines as altered, each marked:

- steer_helper's template: kept; its words are as before, with origin's placeholder now its title.
- spawn_helper's template: kept; the same.
- create_task's template: kept; the same.
- update_task's template: kept; the same.
- settle_task's template: kept; the same.
