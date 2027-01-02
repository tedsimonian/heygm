# Fixed-context restatements

An earlier task restores room under the fixed-context budget, filed from an earlier task when its checks failed on untouched main.
The all-card demo wording and the bounded fact retrieval guidance each fit the 19,700 ceiling alone, but together the GM's fixed context measured 19,710.
An earlier task's tighter `update_task` wording then brought it to 19,695, five tokens under the ceiling.
The ceiling cannot rise past 19,772 without failing the smallest local window's conversation-space check, so three tool sentences the GM is already told elsewhere are gone.
`emit_card` no longer says a note about no existing work asserts standalone; its `standalone` parameter and the persona's one-off rule still do.
`spawn_helper`'s `escalate_from` no longer repeats that an escalation never follows a helper's own report or an operational wake; the persona's escalation rule still does.
`check_pr_ci` no longer says to call it on a helper's PR report; the persona's CI rule still opens with that call.
The fixed context falls by 36 tokens, to 19,659, and `tests/gm-fixed-context.test.ts` ledgers each sentence's remaining home.
