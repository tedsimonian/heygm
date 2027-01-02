The one "Are you sure?" the app asks over the window before a press that ends work.
A task card's `Drop task` and `Close as done` take it on a click (`../cards/TaskRecord.prompt.md`), and so does a menu's item that is held (`RowMenu.prompt.md`); held, they run at once (`HoldButton.prompt.md`).
An act nobody can undo takes `AgreeDialog.prompt.md`.
Something shared or charged takes the consent dialog instead (`ConsentDialog.prompt.md`).

**The surface.**
The consent dialog's own (`ModalFrame`): the veil over the whole window and one centred panel that grows in.
`role="alertdialog"`, `aria-modal`, named by its title and described by its sentence.

**The words.**
The title is always `Are you sure?`, in `--font-title` at `--text-lg`.
Under it one short paragraph at `--text-base` / `--fg-2` names what the press does: what stops, and what is kept.
Never the title alone, which would ask a person to agree to something unsaid.

**The buttons.**
At the panel's foot, right-aligned: `Go back` (secondary), then the act, named with the same words as the button that opened the dialog, `danger` where the work is given up and primary where it is finished.
Never `Yes` and `No`, and never `Cancel`, which beside `Drop task` could mean the task.

**The keys.**
Focus starts on Go back, so Enter alone never ends anything.
Tab and ⇧Tab stay inside; Escape and Go back close it and change nothing, and focus returns to the button that opened it.

```jsx
<ConfirmDialog asks="stop-task" message="It ends the task and keeps a copy of its unfinished work."
  act="Drop task" danger onAct={drop} onClose={close} />
```
