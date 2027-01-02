Wraps the one visible `ResponseCard`; ghost edges peek above when more cards wait, with previous, next and "2 / 5" under it.

```jsx
<CardStack index={i} count={5} unreadBefore={0} unreadAfter={1} onPrev={p} onNext={n}>
  <div style={{position: 'relative'}}><CardPeeks count={5}/><ResponseCard …/></div>
</CardStack>
```

The component is `src/renderer/src/design/cards/CardStack.tsx`, and the stage that fills it is `src/renderer/src/app/stage/CardLayer.tsx`.
Only one card is ever shown, and cards are ordered by importance.
On Home the stack holds questions and problems; news waits in Finished under the board, unless it answers what the person just asked (`docs/renderer.md`, "The three facts").
While a card is up the board and everything on it fades out over `--dur-slow`, and at once under reduced motion.

## The pager

The default stack width is 800 px, and each card keeps its own width while paging.
The pager stands in a lane of its own under the tallest a card can be, 10 px below it, so it never moves with a card's height (`envelopeHeight`).
It shows for two entries or more: a 28 px arrow, the position in mono `--text-xs` `--fg-3`, and a 28 px arrow, 6 px apart.
The arrows' labels carry the keys that page from anywhere in the window (⇧⌘[ and ⇧⌘]).
They go round past either end and are never greyed out, and an arrow that holds the keyboard keeps it.
The page number slides 12 px the arrow's way over `--dur-page`; a jump or a change of count changes it at once.
A maximized card stands without peeks, and the pager and the view switch keep a 40 px lane under it.
In the card overlay (`docs/card-overlay.md`) the pager hangs 10 px under the card and moves with it, on its own pill: `--bg-1`, `--line-1`, `--radius-pill`, `--shadow-2`.

The peeks are the card's own solid surface at full opacity, 14 px tall: one for two cards, two for more, each 7 px higher and 7 px narrower at each side than the one in front.
Depth comes from their offset and outline, never from transparency.
Each card's drawing owns its peeks, so they arrive, move and leave with it.

### New cards

A new card never steals the stage; it lands on the stack unseen.

- A 6 px `--accent` dot, ringed in `--bg-0`, stands on the arrow that leads to it.
- One accent mono Badge, "1 new", stands beside the pager, outside the centred arrows, so they never move under the pointer.

The badge is a button (⌥⇧⌘]): each press shows the next new card, most important first, and once it has shown them all it goes away.
When the only new card is the shown one, a press marks it read, and its rest words are "Mark this card as read".
A dot shows only for a card that lies that way before the pager's end, not for one reached by going round.
A card counts as seen only once it is drawn in a window in front; a revision or an author's answer makes it new again.
Nothing on the badge animates.

A reply never moves a card: it stays in its place with its thread, and its author's answer redraws there.
A card an author marks to hold its place is the one kind that comes forward over another.

## Motion

The first card on an empty stage fades in, rises `--move-arrive` (12 px) and grows from `--scale-arrive` (98%) over `--dur-arrive` (420 ms).
The cards the window opens with stand still, and a revision, a resize or a new card behind never plays it again.

Replacing one card with another is one move, never an empty frame.
The next card is drawn before it is shown, while the previous one stays in sight and does nothing; meanwhile the position's number reads the destination at 40% opacity.

- **An arrow.**
  The next card slides in from the arrow's side as the other slides out, both `--move-page` (32 px) over `--dur-page` (300 ms).
- **A card that left the stack.**
  It drops `--move-drop` (10 px) to `--scale-stack` (97%) and fades over `--dur-quick` (200 ms), while the next comes forward from `--move-stack` (8 px) up over `--dur-page` and the peeks move up one place.
  The last card drops away the same way.
- **Anything else,** such as a jump to a record: one crossfade over `--dur-fast`.

The stage's height eases to the next card's over `--dur-med`, centre fixed; width never eases.
Title and body arrive together.
A selection or an action takes effect at once and never waits for a drawing.
A press while the height eases holds the card still, so the control under the pointer stays put.
Growth in the same card is immediate, and reduced motion makes every move a cut.

## Order and leaving

Cards sort by priority, then by how urgent their task is, then oldest first.
When the shown card leaves, the first unread card comes up, else the one after it, else the one before.
A card the person had seen stays in its place, ended, when its author takes it back (`ResponseCard.prompt.md`).
Notes never hide by themselves after reading or with time.

Held views join the same stack, ahead of the cards: a task's record, a past card, a task's browser (`TaskBrowser.prompt.md`) and a panel's card (`PanelCard.prompt.md`).
Opening one brings it to the front, and Hide or Esc closes only the one that is shown.
Esc closes no card.
A view opened from a card returns to that card.
Only the shown entry tells the GM what the person's next message is about.

## Cards put aside

A card put aside stays open but leaves the stack, its count and its new dot, with no question asked.
Its reading place, picks and reply stay.
A revision or an author's answer brings it back, unread, and a card someone points at comes back in front.
"Put every card aside or bring them back" (⌥⇧⌘M) puts the whole stack aside in one move and leaves the keyboard in the message box; on an empty stage the same key brings them all back.
A ⌥-click on any card's minus does the same.

## Held back by the project focus

While the window is focused on a project (`../core/ProjectFocus.prompt.md`), cards about other projects are held back: they stay open but leave the stack, its count and its new dot, with no marker of their own.
Cards about no task stay, and so does anything the person opened.
The project pill is the one notice, and counts what waits elsewhere.
Picking the card's project or All projects returns it to its place, unread if it arrived while held.
A card someone points at comes to the front without moving the focus.

## The list view

The stage shows the waiting cards as a stack, the default, or as a list; the view switch changes it (`docs/renderer.md`, "The list view").
With one entry both views show it open, and the switch offers no List.
On the resting list the pager's arrows give way to the count of cards, in the same cell so nothing beside them moves, and "1 new" is a plain count.

The list is one surface, the card's own, 800 px wide, or 1,040 px when cards open full or maximized.
It grows no taller than 528 px, 60% of the window or the room a card has, and its rows scroll under the head.
The head is 48 px over a `--line-1` hairline: "Open cards" at `--text-md` weight 500 with 20 px before it, and the minus that puts every card aside at the other end.

A row is 44 px, in columns every row shares:

1. A 6 px dot: `--accent` while the card is new, or the orange working dot, "Helper working" on rest, while its helper works.
2. The kind chip, "Decision", "Needs you" or "Ended"; a note has none.
3. The task's key in mono `--text-xs` `--fg-3`, with its priority mark, or "GM" after its projects; this column is as wide as the widest key.
4. The card's title at `--text-sm`, `--fg-1` and weight 500 while new, `--fg-2` once read.
5. The time it arrived, or the date before today.

The lit row, the stack's shown entry, takes `--accent-dim`; the row under the pointer a 5% `--fg-1` fill.
Under the pointer the time fades and the quick actions take its place over `--dur-fast`: the entry's own minus, and a check on a note that needs only Done or Got it.
A held view's row shows its own heading, with no chip, new dot or time.
Cards put aside fold at the foot under one "3 put aside" line; opened, they scroll past four rows, and a press brings one back.

Opening a row and coming back are Depth: the list steps back to `--scale-stack` and fades while the card comes forward, both over `--dur-page`.
A card opened from the list stands alone, with no peeks, and has the arrows again.

## The view switch

The stage's views stand in one row: List, Stack and Conversation (`docs/renderer.md`, "The center views").
The switch hangs left of the pager, `--space-2` from it and outside its flow: one 24 px `quiet` `IconButton` per view, 2 px apart.
Its icons are 16 px, drawn in 1 px lines on half-unit coordinates: a dotted list, a card with one behind it, and a chat bubble.
Nothing in it draws in `--accent`, which this row keeps for a new card.

- At rest it shows only the lit view's icon, `--fg-3` and pressed, with no outline; the others keep their room unseen.
- The pointer over it, or the keyboard in it, brings the others in over `--dur-fast`, draws a 1 px `--line-1` pill round them and turns the lit one `--fg-1` on `--bg-3`.
- Each label is its view's name; List and Stack carry ⇧⌘U where that key goes.

On the studio, Conversation opens the Chat tab in the side place and leaves the card where it is.
With "Keep everything open on the studio" on, it is a view of the stage instead (`Conversation.prompt.md`): the pager then shows the count of cards, and its arrows step to the stack.
A change of view by the switch or by ⌥⌘← and ⌥⌘→ slides by the row's order, as paging does.
The card overlay draws no switch.

## Side by side

On a wide window the views stand as columns, `--space-4` apart and centred as a group (`docs/renderer.md`, "Side-by-side views").
The list, 440 px, stands beside the card once 576 px are free next to a full-size card.
With "Keep everything open on the studio" on, the conversation, 560 px, may take the list's place, and all three stand from 1,032 px.
Each column rests vertically centred and keeps its own surface, and the pager hangs under the card's.
The switch lights every view on screen and marks the one that holds the keyboard with a 12 by 1 px line in its own color; a press puts the keyboard in that column.
A maximized card covers the columns, and restoring it brings them back.
"Show views side by side", in Settings → Look and sound under More options, turns the columns off.
