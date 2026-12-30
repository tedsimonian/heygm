# Conversation

Everything the person and the GM said to each other, with the cards they answered, drawn by `src/renderer/src/app/ConversationCard.tsx` (behavior in `docs/composer.md`, "The conversation").
Cards are how HeyGM asks and reports; the conversation is for a person who thinks in a chat, and for finding a recent card.

It stands in one of two places:

- **The Chat tab of the side place**, on the right of the studio (`docs/renderer.md`, "The side place").
  This is where Talk to your GM opens it.
- **A view of the stage**, beside the list and the stack, when "Keep everything open on the studio" is on in Settings → Look and sound (`CardStack.prompt.md`, "The view switch").

## In the side place

- No card stands around it: the rounds scroll with `--space-4` around them, and the message box stands at the foot.
- It shows every round, with no Cards view.
- While the message box is empty and the GM is not at work, four small secondary buttons stand over it: "I have a new idea", "Change something", "Something is broken" and "Ask a question".
  Each starts a message for the person to finish.
  They give way when the tab has little height.
- The answer shows as the GM writes it.

## On the stage

- A `ResponseCard` with no kind chip (`kindChip={false}`): a quiet "Conversation" heading in `--fg-2` at `--text-sm`, then `GroupedPills` for its two views, Everything and Cards.
- No actions, reply row or footer; the shared minus or Esc closes it and shows the view it stood over, and Find in this card searches what it has read.
- No peeks: it is no entry of the stack, and the pager under it shows the count of cards.
- 720 px wide until the person drags it, between the regular and wide sizes (`CONVERSATION_WIDTH`).
- The lines of the last turn above the message box are not drawn while it shows; the message box is its field.

## Everything

The oldest round is at the top and the newest at the foot, where it opens.
Opened on one round, it centers that round and outlines it in a 1 px `--accent` line, `--space-2` outside it at `--radius-m`, which fades over `--dur-slow` after 1.6 s.

- **Day line.**
  A hairline in `--line-1` either side of the day's name (Today, Yesterday, or the weekday and date), mono `--text-xs` in `--fg-3`, `--space-2` above and below.
- **Time.**
  Mono `--text-xs` in `--fg-3`, centred, drawn only where the minute changes.
- **The person's words.**
  Whole, in a soft grey bubble (`--fg-1` at 8%, corners 11, 11, 4 and 11 px, padding 3 px by 10 px), `--text-sm` in `--fg-1`, on the right, at most 82% of the width, selectable; a message that was only pictures reads "A picture".
  Words said on a call have the voice mark before them.
  A message taken back is struck through in `--fg-3` in a 4% bubble after a quiet "Reverted", and one that replaced another folds the earlier words under "Edited".
- **The GM's words.**
  Unboxed on the left beside its 14 px console mark in `--accent`, `--text-base` in `--fg-1`, line breaks kept, at most 92% of the width; `--danger` for a problem.
  While it works on the newest message the mark turns `--hot` and three dots light up in turn on its screen, and "Working…" in `--fg-3` stands in for a reply not yet given; under reduced motion the dots stand still.
- **A card tile.**
  Before each act on a card: a button with a 1 px `--line-1` border, `--radius-m`, `--bg-2` fill (`--bg-3` and `--line-2` on hover), padding `--space-2` by `--space-3`, with the card's kind chip, its title at `--text-sm` cut with an ellipsis, and its task's key in mono `--text-xs` `--fg-3`.
  A press of a card's button follows as the person's bubble, "Chose “Approve and build”"; a line typed under it follows as their bubble, then the author's first answer: the GM beside its mark, a helper after a mono "Helper" label.
- Rounds are `--space-5` apart; the parts of a round `--space-2`.
- With nothing said yet one `--fg-3` line says that there is nothing here yet and what will show (`shellConversationEmpty`).

## Cards

- "Waiting on you", a mono `--text-xs` heading in `--fg-3`, over the live cards, those put aside included, newest first, each a tile with its time under it.
- "Answered" over the cards the person acted on, newest first, each once: its tile, then "You chose “…”" or "You replied “…”" and when, in `--fg-3` at `--text-xs`.
- A tile opens its card in front of it by Depth: a live card on the stack, a closed one as a past card; Esc, the past card's minus, the Conversation segment or the card's Hide returns to the conversation in this view.
- ↓ and ↑ on a tile go to the next or the previous tile; Enter opens it.

## Under a project focus

While the window is focused on a project (`../core/ProjectFocus.prompt.md`), it shows only the rounds about that project and those about no project, and Waiting on you leaves out the cards the stack holds back.
Nothing marks what was left out: the pill is the one notice, and All projects brings every round back.

## Reading on

Scrolling to the oldest end reads the next rounds and keeps the reader where they were, with "Reading earlier rounds…" in `--fg-3` while it reads.
When only the newest rounds can be read, it says "Only your last two messages could be read."
