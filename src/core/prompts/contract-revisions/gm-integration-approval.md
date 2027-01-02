# The GM's integration calls ask on the app's card

The second piece of an earlier task, built on the person's Approve and build from an earlier task (q1 "Yes, like any action, but its card highlights Only this time, so Always allow takes a deliberate click"; q2 "Like a new connection: every action asks until you choose Always allow").
The GM no longer starts a helper for an action at Asks you.
`use_integration` now runs an Always allowed action of any effect from its seat; any other call needs its `reason`, and the app holds the exact call on a row it files for the app's own approval card, naming the GM as the one who asks.
The GM emits no card of its own, does not repeat the call, and hears the outcome once as a `write-answered` wake; a refusal's wake tells it to call the integration again with a reason to ask again.
The rule's one home is the `use_integration` description; the wake carries the outcome.
The `integration-add-mcp` catalog line no longer says a server's read-only tools run: each asks until the person chooses Always allow, as an earlier task made it.
The new words cost the fixed part about 20 tokens by the app's count, under the 19,772 boundary.
