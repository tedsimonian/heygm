# The served prompts come back under their budgets

The prompt-budget check on main failed after two small additions: the GM's core read 19,923 tokens against its 19,772 budget, and a helper on Claude at the reviewed tier read 26,688 against 26,624.

What changed: wording only.
Unpinned sentences in the GM's core, the helper prompt and several tool descriptions are shorter, and the `ask_id` parameter, served on 16 GM tools, says its one rule in fewer words.
No rule is removed, and every string the tests and the ledgers pin is untouched.

Home: unchanged for every rule.
The fixed context shrinks by about 215 tokens for the GM and about 120 for a helper on Claude (`tests/gm-fixed-context.test.ts`, `tests/helper-fixed-context.test.ts`).
