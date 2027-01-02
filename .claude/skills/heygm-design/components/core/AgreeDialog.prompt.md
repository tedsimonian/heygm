The box before an act nobody can undo: deleting files, records, an automatic job, a secret, or HeyGM itself.
An act that can come back is held instead (`HoldButton.prompt.md`).

**The surface.**
The consent dialog's own (`ModalFrame`): the veil over the whole window and one centred panel that grows in.
`role="alertdialog"`, `aria-modal`, named by its title and described by its lines.

**The words.**
The title names the act and the thing, such as `Delete all work records?`.
Under it, plain lines at `--text-base` / `--fg-2` say exactly what goes and what stays.
The last line is always `This can't be undone.`, in `--danger`.
Then `Type "I agree" to go on` over one field, in the person's own language.

**The buttons.**
At the panel's foot, right-aligned: `Go back` (secondary, or the surface's own safe word, such as `Keep secret`), then the act in `danger`.
The act stays off until the words are typed; letter case, extra spaces and the kind of apostrophe do not matter (`agreed`, `src/shared/agree.ts`).

**The keys.**
Focus starts in the field.
Enter does nothing until the words are typed.
Tab stays inside; Escape and Go back change nothing, and focus returns to the button that opened the box.
While the act runs, nothing in the box can be pressed.

The screens shown when HeyGM cannot open draw the same field on their own page (`src/main/reset/screen.ts`).

```jsx
<AgreeDialog name="purge" title="Delete all work records?" lines={["Every task and its talk goes.", "Your games stay."]}
  act="Delete the records" pending={deleting} onAct={purge} onClose={close} />
```
