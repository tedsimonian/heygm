# Source parameters are served bare

The prompt-budget check on main failed with the GM's core 42 tokens over its budget, after the shared panel listing added a sentence to `install_plugin` and the app's own line moves a clause to `move_task`'s `stay_from`.
The trim removes pointers that repeat what another served text says, so the core reads 21,662 of 21,820, down from 21,862.

| Removed | Where it is still said |
| --- | --- |
| "As create_task's origin." on every other tool's `origin` | The core: "beside any wake, name the message, or that wake's source with origin."; `create_task`'s `origin` names the ids, and the refusal names each run, card and report the turn holds. |
| "As spawn_helper's ask_id." on `emit_card`, `steer_helper` and `create_task` | The core: "A tool's ask_id is the open_asks id it answers at any step, never a task's id or key"; `spawn_helper`'s `ask_id` says to name every id, and each parameter still takes a list. |
| "Set each only as its rule says and omit the rest." on `spawn_helper`'s `shape` | The core: "Pass only known facts in spawn_helper's shape."; each field keeps its own rule. |

A helper's served text does not change.
