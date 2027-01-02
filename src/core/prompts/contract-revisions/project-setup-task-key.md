# GM can name a new project's task key when it proposes the project

Step 4 of the HeyGM rename plan in an earlier task, whose person answered "HGM, as you chose; keep step 4": the app derives `INFI` from "heygm", so a project could not take the key the person chose.
`app_change project-setup`'s value now takes an optional `key` beside `kind` and its spec, the same field Settings' Add project sends.
The setup card shows it as a "Task key" fact, and its Add project, or its fresh-clone choice, adds the project with that key.
A key that is not 2-4 letters or digits, or that any project has, Scratch and removed projects included, is refused at the ask in words, and no card goes up.
`app_state`'s `project-setup` line now says to pass `key` only when the person chose the task key; the app derives one otherwise.
The served prompt and every tool description are unchanged, so the fixed part costs nothing more.

The ledger entry that comes with it:

The chosen task key. project-setup's value takes an optional key (2-4 letters or digits) that the person chose; the setup card shows it and its Add project uses it, and a key another project has is refused in words before any card.
