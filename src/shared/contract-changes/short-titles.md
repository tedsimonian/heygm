A task's view (`taskViewSchema`, read in `gm:tasks:board` and `gm:tasks:detail`) carries an optional `shortTitle`: its name in at most three words, as its title's author wrote it.
A placed helper's `gm:work:followup` and `gm:work:start-program` may carry `shortTitle` too.
An older side reads no `shortTitle`, and an older home drops it from a helper's call, so the task reads its title's first three words instead.
