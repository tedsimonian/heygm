# Work not joined yet

A task's delivery can say `unjoined`: `waiting` when the task finished with changes that were saved and not joined to its project, and `left` once the person leaves them out.
`inf:task:leave-out` takes a task's id and sets `left`; it refuses a task with nothing waiting.
An older window draws such a task as finished, as before, and an older home answers no such request, so its window shows no choice about it.
