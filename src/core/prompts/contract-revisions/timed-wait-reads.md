# Name a time the GM set, in the person's zone, with its reason

Outside issue #1162: a task held until a set time showed when the hold was set but neither the time nor why, and the GM's own reads said no more.
An unstarted task's `studio_status` and `tasks` wait read "Waiting for its start time · since <when it was set>", a started task's hold read "a set time" in `tasks` and nothing in `studio_status`, and the hold's answer gave the time in UTC only, so a start time hours off from the one its reason named went unnoticed.
`start_after` could not take a reason at all.

What the GM is now served:
- `studio_status` carries `hold` on a task whose wait is a time the GM set: `starts <time>: <reason>` for an unstarted task's `start_after` `at_time`, `held until <time>: <reason>` for a started task's `update_task` hold, the time in the person's zone (`servedHoldWords`). A helper's check-back keeps its own `checkBack` and is not a `hold`.
- A started task's studio row in the context carries the same `hold`.
- A `tasks` row, in a list and a key read, carries the same `hold`; its `waiting` is unchanged, so an unstarted task's still matches the screens' queue line. The `tasks` description's list sentence names it: "a list row is key, status, title, waiting line, hold and closing reason", one word more.
- `update_task` `hold`'s answer gives the time in the person's zone instead of UTC.
- `spawn_helper`'s answer for work queued until a time names that time in the person's zone.
- `spawn_helper`'s `start_after` takes `reason`, one line of what the work waits for, with `at_time` only; the host refuses it beside `after_task` or `when_quota_resets`, or alone. Its one home is the `start_after` group's description, which gains the line `reason: with at_time only: one line of what it waits for`, about 12 tokens.

The core and every other tool description are unchanged. Tool answers, the context's `hold` and the reads' fields cost nothing in the fixed context; a held task's row grows by its one line.
