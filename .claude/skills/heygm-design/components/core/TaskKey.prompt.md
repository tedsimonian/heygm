# Task keys

A task key the app writes as text, such as `MOTH-12`, is a link to that task wherever a person reads it: a card's body, its title and its thread, the task record, Activity, Knowledge and Settings.
Resting on it shows a summary, and a click or Enter opens the task's record.
One rule, one summary and one way of opening serve every place.
A card body's keys are linked by its frame's bridge (`../cards/ResponseCard`, "Task keys in a body"), a panel's by `PanelTaskKeyText`, and the window's own by `TaskKeyLink` (`src/renderer/src/design/panel/TaskKey.tsx`, `src/renderer/src/cards/TaskKey.tsx`).

- **Two parts.**
  Every key is two links in one: the project part, `MOTH`, and the number part, `-12`, each a Tab stop of its own with the focus ring.
  Resting on or focusing the number part opens the task's summary.
  Resting on or focusing the project part opens the project's summary (`../projects/ProjectSummary`) in the same layer, after the same beat, placed and closed by the same rules, and lights that project's helpers on the stage as a project pill's rest does (`ProjectFocus.prompt.md`).
  A click or Enter on either part opens the task's record.
  Both parts are named by the whole key, so a screen reader hears `MOTH-12` on either one, never a fragment.
  On a task's own record the key stands in Details: its number stays text, its project part links, and a click there leaves the record as it is.
  A row that is itself one control, such as a row of the card list, draws its key in the same look as text (`TaskKeyText`).
  A key an author wrote as their own `data-inf-task` link acts as the number part.

- **Which words.**
  Only a key that is exactly a recorded task's key links: a word shaped like a key that names no task, a lowercase key, or part of a longer word (`MOTH-12-plan`) stays text.
  Nothing near is guessed.
  A task's own key stays text on its own summary and task browser.
  On a card every key in the title, the body and the thread links, the card's own task's included, so the same key never reads as a link in one place and as text in another.
- **The card's own key.**
  A card about a task leads its head with that task's name, never its key (`CardTaskKey`): the task's priority mark, then its title at `--text-sm` / `--fg-3` in the UI font, cut with an ellipsis, `--fg-1` and underlined under the pointer, under the keyboard's focus or while a rest elsewhere lights its task.
  Its rest opens the task's summary, and a click or Enter opens the task's record in front of the card, never the task's waiting decision, which is the card itself; Hide or Esc on that record comes back to the card while it is still up.
  A meta line that only repeats the name is not drawn.
  Every card about a task has it the same way, a helper's card and the app's own.
  A card the GM writes names no task in its head, even when its buttons act on one: it names its tasks in its words, where each key is a link.
  Its head names their projects instead, before “GM”, as project parts alone: `MOTH · GM`, `MOTH · REEF · GM`, and past two `MOTH · REEF · +1 · GM`.
  Each is a Tab stop in the project part's look, named "Project MOTH": its rest opens the project's summary and lights its helpers, and a click or Enter opens the record of the task that brought it in, in front of the card.
  `+1` is text.
  A card about no task, such as a provider's sign-in, draws neither.
- **Where a key stays text.**
  A key inside a control that already does one thing stays text, so the control keeps its one action: a button, a toggle's summary, a link, a draft button, an action label, a Tasks row or a board tile, a Knowledge list row, a card list row, a collapsed panel's newest line and a thread's collapsed cue.
  A choice's label in a card body is not such a control: its key links, a click on the key opens the task and leaves the choice as it was, and the label's other words still pick it.
  The last turn at the message box is plain text, so its keys stay text too (`../voice/VoiceInput`).
  A confirmation sentence, such as a dropped task's or a board move's, stays text, since following a link would abandon the confirmation.
  So do the keys in a summary, the board's passing status line, Diagnostics' raw records, inputs, menus, notifications and what a screen reader announces.
- **How it reads.**
  In words, such as a card's body or title, a thread line, the record's Now line, a refusal or a finding's statement, both parts read as the body's other links: `--accent`, underlined, in the font around them, with a pointer cursor; the part rested on gets the row hover surface (`--bg-3`, `--radius-s`).
  In a dense list the window or a panel draws, such as an Activity line, the record's Details or a Usage row, both parts are underlined: the project part at full strength (`--fg-1`, weight 500), so a project reads at a glance, and the number in the list's own dim mono.
  The part rested on or focused turns `--accent`, so a column of keys never outshouts the words.
- **Lit by a rest elsewhere.**
  While the same task rests anywhere else (its helper, its Tasks row or tile, another key), the number part of every key of that task takes the look its own rest gives it.
  No summary opens for it and nothing moves; it clears the instant that rest ends.
- **Rest.**
  Resting on a key opens the helper's summary for its task (`../gm/Helper`, "Reading a helper") after the same beat (130ms): the same panel and the same shared facts, in the same order and words, as its Tasks row (`../now/NowPanel`, "Row hover").
  The summary stands beside the surface the key is on, level with the key: outside the card, beside the panel in the side place, or outside the Settings page.
  It is in the window-wide layer above the panels and the cards, and never takes the pointer.
- **The keyboard.**
  The keyboard's focus on a part opens the same summary as the pointer's rest, once the key is in view, and Enter opens the task as a click does.
  In Activity the list stays one stop that the arrows scroll, and each key's parts after it are stops of their own; F6 leaves for the next part of the window.
- **Closing.**
  A cut, as for a row: when the pointer or the focus leaves the key, on Esc, on a press on the key, on any other key press, when what it is in scrolls or takes a new revision, when the window resizes or loses focus, or when the key goes away.
  After Esc or a press it stays closed until the pointer or the focus leaves that key.
  Esc closes only the summary, never the card or the Settings under it.
- **Click.**
  A click on the key, or Enter on it, opens the task's record at the front of the stack, even when a card waits for that task.
  Hide or Esc returns to the card the key was clicked from while that card is still shown.
  Tasks rows and board tiles instead show the waiting decision, deferred action or newest showable card, with the record as the fallback.
  A key in Settings leaves Settings for the main view first.
  Only the person's own click or key opens a task.
  It is navigation, never a card action: it runs no effect, sends nothing to an author, and works on a past card too.
