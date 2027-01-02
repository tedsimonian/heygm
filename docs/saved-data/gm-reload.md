# The GM's measured reload

The settings row `gm-reload` holds the size the GM's conversation last started a stretch at,
with the conversation it was read in (`SeatSummaryPoint`,
its one writer;
`docs/gm-runaway-hardening.md`,
"The GM's own point").
No migration adds it:
without it,
or with one this build cannot read,
the GM's point stays at the floor until its next summary is measured,
and one that names another conversation stands until then.
An older build never reads it, so its GM summarizes at that build's own point.
