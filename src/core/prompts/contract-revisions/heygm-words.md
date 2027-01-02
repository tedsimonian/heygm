# The GM and its helpers read HeyGM's own words

Ted's ask of 2026-12-30: nothing in HeyGM keeps a name of the original project, the words its agents read included.
The served text called the GM by an older name, its helpers and the studio by another, and the tools, command groups and runbook guides were named after them.
It now says GM, helper, studio and person everywhere, the words the app shows (`docs/voice/app.md`).

- **Altered:** every tool, command and reply that named a helper or the studio by its older word, such as `spawn_helper`, `studio_status` and `heygm-studio-axi`, and the line that opens the app's own word to the GM, `[gm-op]`.
- **Altered:** a runbook's guides are `gm` and `studio`. A runbook written with the older keys still loads (`manifestInTodaysNames`, `src/shared/runbooks.ts`).
- **Dropped or added:** no rule. What the GM is asked to do, and when, stays as it was.

Saved conversations take the new names with the rest of the saved work (`docs/saved-data-compatibility.md`, "Older names"), so a conversation that goes on reads one set of names.
