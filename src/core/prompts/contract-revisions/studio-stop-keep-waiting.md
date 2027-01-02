# A studio-stopped task the person keeps waiting records their stop

An outside request (#1001) showed the card saying a task is standing still coming back again and again after the person moved the task to the backlog, said to keep it paused and chose Leave it.
Its reproduction found that the next-move wake for a task its studio stopped told the GM to put the stop to the person on a card, but never said to record the person's answer when they say to keep it waiting, so nothing marked the task as stopped by the person and the question kept coming back.
The next-move wake for other parked work already says to record that stop with `update_task` `person_stop`.

What the GM is now told:

- The next-move wake for a task its studio stopped says, after putting the stop to the person on a card naming it, that when they say to keep it waiting the GM records that with `update_task` `person_stop` true.

Home: the next-move wake for a task its studio stopped; the general next-move wake keeps its own sentence on `person_stop`.
That wake's sentence "otherwise put the stop to the person on a card naming it in task_id, or drop it with update_task drop and a reason if it is no longer needed" is altered only by the added clause; its meaning is otherwise kept.
The GM's fixed context does not grow: a wake is served only when it comes, and this one gains about twenty tokens.
