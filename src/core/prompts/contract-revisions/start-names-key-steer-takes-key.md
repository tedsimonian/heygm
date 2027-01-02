# The start answer names the key; steer and interrupt take one

An earlier task's audit of a day of sessions found the GM told the person a wrong task key twice: spawn_helper answered only "Recorded task <id>", so the GM counted up from the last key it had read, and the task was in another project with keys of its own.
The same day steer_helper and interrupt_helper refused a task key eight times, because they took only the id while the task tools already took either.
The person chose to start the fix as proposed, with no added instruction against guessing.

spawn_helper's answer, recorded or queued, now names the new task's key and title after its id: "Recorded task <id>, key <key>, titled "<title>"".
A task with no key yet answers without it.
steer_helper's and interrupt_helper's task_id now reads "Task id or key", and both resolve a key through the same resolver the task tools use; a ref that names no record goes on as given, as before.

Each rule's one home is the tool answer or the parameter description; nothing is added to the core.
