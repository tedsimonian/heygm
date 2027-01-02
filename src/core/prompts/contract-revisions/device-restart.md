# The GM can restart HeyGM on a computer that runs work

The plan for restarting a connected computer and for SSH awareness; the person chose "Approve and build", and this is its piece 2.
The person asked for a Restart action for each connected computer, run from Settings, Devices, and by the GM.

What the GM is now told:

- A new settings act, `device-restart` (area general, tier asked), restarts HeyGM on a computer that runs work, as its Restart HeyGM in Devices does. Its line says the studio's work there is saved first for at most a minute, that it restarts over this computer's SSH or by an order over its connection, and that the answer comes once it is back or the wait passes. Its current value lists each computer with `restartBy` (`ssh` or `connection`) or `restartNot` (`busy`, `other-gm`, `out-of-reach` or `no-work`), and its answer is `{restarted, back}`, `{letGo}` after Restart later, or `{refused}` with one of those reasons, `update-instead`, `not-logged-in` or `failed`.
- The `computers` rule served while a `computer_versions` line carries `ssh` names `device-restart` beside `device-update` and `device-try-again` among the app's own actions to use first for HeyGM there.

Homes: the act's line is its own, read through `app_state`; the rule's one changed sentence stays the context block's `computers`, served only while a line carries `ssh`, so the fixed context does not grow.
`node scripts/served-sentences.ts` lists no removed or altered sentence in the measured readings: the act's line is new, and the altered rule is served only with a computer added by its address, which those readings hold none of.
The host adds no verdict: whether to restart, and when, stays the GM's judgment under the act's asked tier.
