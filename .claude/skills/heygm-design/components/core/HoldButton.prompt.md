The button for an act that skips, ends or removes something that can come back: it is pressed and held.
An act nobody can undo takes `AgreeDialog` instead (`AgreeDialog.prompt.md`).
Saving, closing and hiding take plain buttons.

**Held.**
Holding for 1.2 seconds does it (`HOLD_MS`).
Meanwhile the words read `Keep holding…`, the line turns `--danger`, and a 5px `--danger` line fills under the words from where they start.
Letting go early does nothing, and the line runs back.
The button keeps its size: both words keep their room.

**What is left out fades.**
Where the thing is in sight, such as a step's cartridge on the Roadmap or a file, it fades while the button is held (`:has([data-holding])`).
Under reduced motion it fades without moving.

**A click asks.**
A quick click, and a press by a screen reader or a switch, which cannot hold, never does it.
It turns the button into a short question in its own place, such as "Go on without Build?", with `Go back` focused, then the act.
Where the surface already has a question of its own, a click opens that one (`onAsk`), so nothing is asked twice.
Everyone can act, and a slip never does.

**The words.**
On the Roadmap the button says it: `Hold to go on without this step`.
Elsewhere it keeps its own word, such as `Remove`, and its label on rest says "Press and hold.
A click asks first."
While it is held it says "Keep holding...", and it keeps room for both so its width never changes.
In a card's foot, where the reply box needs that room, it keeps its own word and only fills (`sameWords`).

**The keys.**
Enter and Space are held as the pointer is.
A key acts once however long it stays down, and holds nothing that gets focus next.
Escape leaves the question, and focus returns to the button.

**In a menu.**
An item with `hold` works the same way (`RowMenu.prompt.md`): held, it runs, and a click closes the menu and asks "Are you sure?"
(`ConfirmDialog.prompt.md`) with that sentence.

Import it from its own file, never from the design index, because its style sheet would reach the card frames.

```jsx
<HoldButton name="skip-step" asks="Go on without Build?" act="Go on" onDone={skip}>
  Hold to go on without this step
</HoldButton>
```
