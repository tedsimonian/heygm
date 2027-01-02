A part in a helper's plan card's `planParts` (`gm:work:card`) gains the optional `waits_for`: an outside event, as an Automation rule names it, that the part's start also waits for (docs/task-graph.md, "A part that waits for an outside event").
A home without this change drops the field, so the part is filed without that wait and starts once its needs are met, as before.
A computer without this change never sends it, so its helpers' plan parts wait for no outside event.
