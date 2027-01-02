# Rules from a repository's own files

An approved plan, its project-file-rules part: a repository may declare automation rules in a `.heygm` folder on its default branch, and the GM meets them as rules of the project the repository is in (`docs/project-files.md`).

- The `automation-edit` catalog line adds one passage, its home: a rule with `source` comes from a file in its project's repository, its name, spec, prompt and projectId change only in that file, so the GM proposes a change to the file instead; `enable` and `standingStarts` still work, and `pending` is a change to its file that runs only after the person's Apply.
- A new catalog line, `automation-apply`, of the person's own tier: it says such a change runs only after the person's Apply in Settings.
- The `scheduled` wake of a file rule's run adds a clause naming the repository, the rule's file and the commit it was declared at.
- A new wake, `project-files-faulty`, its home: once per default-branch commit holding faults, it names the repository, its project, the commit and each fault with what it holds back, and asks the GM to tell the person once, on a note.

Nothing in the core prompt or a tool description changes, so the fixed context does not grow; the catalog line and the two wakes are read only when they apply.
