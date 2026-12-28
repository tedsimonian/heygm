# Finished news and the lists on Home

The layout record gains `newsAsCards`, set only while finished news comes forward as cards of its own; without it that news waits in Finished on Home.
The Tasks and Activity panels are hidden until `hiddenPanels` holds `false` for them, so a layout record now keeps `false` where it used to drop the panel's key.
A home without `newsAsCards` drops it from a saved layout, and news then waits in Finished.
