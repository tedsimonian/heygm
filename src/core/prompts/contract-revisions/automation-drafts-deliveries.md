# Schedules can be drafts, and a scheduled wake can say it waited

The last of Automation version one from a plan, which the person approved to build for scheduled automations only.
The plan says an underspecified request stays a draft and new ongoing rules need the person's direction.
`schedule_prompt` gains `draft`: GM passes it when the person's ask leaves details open, and the person turns the rule on in Settings → Automation after a review.
A recurring schedule made outside a person's own turn is saved as a draft whatever GM passes, and the tool's answer says so; a one-time reminder still runs.
The context block's schedule list marks a draft `(draft)` as it marks a paused one `(paused)`.
A scheduled wake carries its run's id, unrendered, and a delivery that later occurrences folded into while it waited unsent reads "missed while GM was closed or busy" instead of "closed".

The tool's description pays for the new words: "recurring or once" (the parameters say it) went, and "Fires only while the app runs; missed fires run once at the next launch, flagged as catch-up." became "Runs only while the app does; missed runs fold into one.", since the wake itself says catch-up.
The fixed context stays inside its 18,250 budget.

The ledger entry that comes with it:

schedule_prompt takes draft; a recurring schedule made outside a person's turn is a draft; a scheduled wake carries its run and says when it waited.
