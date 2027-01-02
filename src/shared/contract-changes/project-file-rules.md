# Rules from a project's own files

Adds the optional `source` and `pending` fields to an automation rule (`gm:automation:list`, `gm:automation:save`, `gm:automation:state`): the repository and files that declare a rule from a project's `.heygm` folder with the commit whose text it runs, and a change to those files that waits for the person's Apply.
Adds the optional `files` field to the automation list: faults in each repository's project files at the commit last read.
Adds the optional `sourceCommit` field to an automation run (`gm:automation:history`).
Adds the request `gm:automation:apply`, which applies a file rule's waiting change at the commit the view showed and answers the rule, or null once the change removed it.
An older view reads a rule strictly, so a home answers a view that does not list this change its automation list without file rules and without `files`, and refuses that view `gm:automation:save`, `gm:automation:state`, `gm:automation:delete` and `gm:automation:notes-save` on a file rule, with words to update.
A newer view on an older home sees no file rules and never sends `gm:automation:apply`.
