# An ended approval does not carry on

An answer, piece B, approved by the person: a stop ended a kept merge approval while its change waited for a batch, and the GM then told the helper the approval carried on, so the change sat out of line for hours.
A stop still ends the approval, as the person chose on an earlier task; only what the GM is told changes.

- A wake: when a revoked or invalidated approval ends while its change is in its batch, in line or left out, the GM hears once, in the new `approval-left-line` wake, that the change left the line, that the ended approval does not carry on, never to tell the helper it does, and that only a new merge card the person clicks puts it back. The helper hears its own version of the same wake.
- A tool answer: `interrupt_helper` in `interrupt` mode answers, when the stop ended a kept merge approval that stood before it, that it does not carry on and never to tell the helper it does (`STOP_ENDED_APPROVAL`).
- A helper-only wake, `batch-clash-merged`, wakes a left-out change whose clash merged while no approval stood; the GM hears nothing new for it.

The fixed GM context does not grow: no tool's name, description or parameters and no prompt sentence changed; the words arrive only in a wake or a tool answer when the case happens.
