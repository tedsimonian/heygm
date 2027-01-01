The message box: one input for typing and talking to the GM.
At one line it is a pill; as the draft grows it grows upward into a rounded rectangle.
Recording keeps the draft on screen and turns the foot row into abandon (left) / waveform / accept / submit (rightmost).

```jsx
<VoiceInput mode="idle" value={text} onChange={edit} onSubmit={go}/>
<VoiceInput mode="recording" value={text} level={lvl} onAbandon={x} onAccept={ok} onSubmit={go}/>
<VoiceInput mode="idle" disabled keybindHint="connect a subscription first"/>
```

`docs/composer.md` owns how it behaves; this page is how it looks.

**Where it stands.**
On the studio it is at the foot of the chat, the `Chat` tab of the side place (`docs/renderer.md`, "The side place"), as wide as the tab and at most 260px or 40% of the window tall.
Talk to your GM, in the row under the board, opens it, as do its key, a draft another part starts, a recording, a call and a dropped file; a draft, a recording and a call live on while the chat is closed.
Over an empty box four small secondary buttons start a message for the person to finish: "I have a new idea", "Change something", "Something is broken" and "Ask a question"; they step aside in a chat 380px tall or less.
With "Keep everything open on the studio" on (Settings → Look and sound, More options), it stands under the board instead, always there, with the last turn above it ("Under the board", below).

**Hints.**
The empty field's hint is centered, in `--fg-3`: "type, or press/hold right ⌥ to talk", with the chosen key.
For someone new, from the first connected subscription until their first turn, it is "give your GM a task, or press/hold right ⌥ to talk".
With talking off it is "message your GM"; on a call, "talk, or type"; while words come back, "transcribing what you said".
While keys that run only when not typing are installed and the field is not focused, it is "press i to write a message", with the key that goes there.
While the first-launch gate is up the box is `disabled` with the line "connect a subscription first": full opacity, no typing, no submit control and no hold-to-talk.
No error color: an empty app is not a fault.
Every hint has shorter forms and the field shows the fullest that fits its one line, never one cut off mid-sentence; each language's shortest form fits the narrowest box whole (`docs/composer.md`, "Growth and reflow").
When a letter can run a shortcut and the field holds a draft, the [Continue writing hint](../core/TypingMark.prompt.md) sits at the far end of the field.

**Shape.**
One line is `--prompt-height` tall with the `--prompt-radius` corner, the same small corner at every height, on a solid `--surface-input` fill, never blurred.
Its edge is a 1px `--acrylic-border` with the same line again inside it, over `--shadow-card`.
Focus turns the inner line `--accent`; recording, a call and a file held over it draw it 2px.
The field is a textarea at `--text-md` on `--leading-body`, left-aligned.
It grows one line at a time, instantly, up to 8 lines or the room it has, and then scrolls inside.
In the card overlay (`docs/card-overlay.md`) the same input hangs 12px under the pager, typed only, no wider than the card or 560px, on the overlay's pill surface (`--bg-1`, `--line-1`, `--shadow-2`) so it reads over any scene.

**Rows**, top to bottom: the chip row (only when something is attached), the text, and the foot row (only when the draft is multi-line, carries a chip, starts a `/feedback` command, or while recording).
An **Add files** icon button sits left of the field, and the 32px send control inline on the right, on `--accent-dim`.
The foot row carries the key hint on the left (`--text-sm`, `--fg-3`, keys as `KeyCap`: "⏎ send · ⇧⏎ new line"; inside an open code block "in a code block ⏎ adds a line · ⌘⏎ sends"), then the count, then the send control on the right.
The text keeps the send control's column clear at every height, so no line re-wraps when the control moves down to the foot row.

**Keys.**
Enter sends.
Shift+Enter or Option+Enter adds a line, and Cmd+Enter (Ctrl+Enter) always sends.
Inside an open ``` code block Enter adds a line.
An Enter that confirms an input-method candidate (Japanese, Chinese, Korean) neither sends nor adds a line, and Enter while recording is ignored.
Up or Ctrl+P in an empty input brings back the last message sent, words and chips; with anything in the input, either moves the caret.
Page Up and Page Down scroll the shown card's body one screen, keeping the draft, caret and focus.
Tab is never captured, and there is no setting for the Enter key.
The shell keys (Ctrl+U, Ctrl+K, Ctrl+W, Ctrl+Y) and undo are `docs/composer.md`'s, "Shell keys" and "Undo".

**Chips** live in the chip row inside the shell, never above it.
Every paste over 20 lines or 2,000 characters becomes a file chip: mono thumbnail, first non-blank line, “file · N lines · N KB”, and Remove (“Remove file, N lines”).
The chip's icon and words are one button named "Open" and the paste's first line, or a text file's name: a press opens the whole text read-only over the window ([PictureViewer](../cards/PictureViewer.prompt.md), "Text not sent yet"), with Remove from message in its header; Esc returns the focus to the button.
The focus ring goes around the button, inside the chip, with `--space-1` between the words and the ring.
The chip shows no path, and nothing puts its text back inline.
A file that is neither a picture nor text has no button: its chip only removes.
Shorter pastes stay inline.

**Files**: the shell is a drop target, covering its chips; only the input under the pointer lights its border `--accent`, and a file dropped anywhere else is ignored.
**Add files** (paperclip, `--fg-2`) opens the system picker, so everything a drop does has a keyboard path.
A picture becomes a chip with a thumbnail and the file's size, a text file the file chip with "size · Ready", and any other file a chip with a document icon, name, "size · Ready" and Remove.
A file still being read shows the name, "Preparing" and a Cancel (×) control, and send waits for it.
A file too large to be copied with the message reads "size · Stays on this computer".
Screen readers hear each file's name and state through a polite live region.
The limits and what a file is are `docs/composer.md`'s, "Paste and limits" and "Files".

**Waiting pictures**: every picture in the chip row, here, in a card's reply and in the Helper tab box, is the same chip (`WaitingPictures`): a thumbnail `--space-7` (48px) tall at the picture's own shape, 32px to 88px wide, `--radius-xs` with a `--line-1` hairline, then its name (`--fg-1`) over its size (`--fg-3`) at `--text-xs`, then Remove.
The thumbnail is a button named "Open" and the picture's name, with the zoom-in cursor: a press opens the [picture viewer](../cards/PictureViewer.prompt.md) titled "Pictures not sent yet" at that picture, paging the box's waiting pictures, with Remove from message in its header; Esc returns the focus to the thumbnail.
The peek: a mouse resting on the thumbnail for `--delay-label`, or Tab reaching it, shows the picture fitted within 320 × 240px at its own shape on `--bg-2` with a `--line-2` hairline, `--radius-m` and `--shadow-2`, `--space-2` padding, above the message box and `--space-2` clear of it, lined up with the thumbnail and kept inside the window; under the picture its name (`--fg-1`) and "Click or Enter to open" (`--fg-3`) at `--text-xs`.
It moves to another thumbnail at once while it shows or just after it went, as the icon label does; leaving, a press, any key, a drag or the window losing focus takes it away.
It is decoration: hidden from assistive technology, taking no pointer, and never shown for touch.

**Count and limit**: only typed words count (20,000 here; 4,000 in replies).
The count appears from 80%; over the limit it turns `--warn`, send is disabled at 40% opacity, and the hint reads “Too long to send.
Trim it, or paste the long part so it goes as a file.”
Screen readers hear the count at band changes.
Whitespace alone is empty: no send control, and Enter does nothing.

**Recording** keeps the draft: the text stays, read-only and dimmed to 55%, and the foot row becomes abandon (danger, Escape) · waveform · accept (ok) · submit.
With an empty draft the text row folds away, so recording from an empty input is the one-row waveform pill.
The transcript lands at the caret, with a space on either side only where one is missing.
Esc abandons and never clears a draft.

**Dictating into another field**: the key writes where the person is typing.
With focus in a card's reply, a note's comment or the helper's message box, the recording is that field's, and the message box stays as it was: no waveform pill, no "transcribing" hint.
That field keeps its draft on screen, read-only and dimmed to the same 55%, and keeps the focus.
Under it, at the field's own width, the dictation mark: a 28 px row of abandon (28 px `IconButton`, danger, the Escape key) · waveform (24 px tall) · accept (28 px, ok); there is no submit, because the field's own Enter sends.
While the words come back the same row reads "transcribing what you said" in `--text-sm` `--fg-3`, so the field does not jump when the mark goes.
The quiet notice strip's voice lines hang under that field too, at its width, below the mark.
With focus anywhere else, the message box records as above.

**The setting**: Settings → Keyboard and voice has one row, "Talk instead of type", with a key button just before the switch.
While off the button dims and is disabled, and the key is retained.

**Under the pill**: the quiet notice strip, at the message box's column width (edges aligned, `box-sizing: border-box`), `--bg-1` on a `--line-1` hairline, `--radius-m`, one `--text-sm` `--fg-2` sentence or two and at most two `sm` buttons on the right (ghost for the way out, primary for the acknowledgement).
It hangs in its own container at the foot of the studio, so it moves nothing while it fits there.
It carries the voice model's download consent, progress and errors, microphone access, the stop after 20 minutes of talk, a call that ended by itself, the first launch's Diagnostics disclosure, and the composer's own line (one ghost "Dismiss notice") when it kept what the person typed or pasted instead of taking it, such as "That message did not send." or "Up to 4 files per message."
The composer's line sits first; its words live in `src/shared/composer.ts`.
It never stacks more than one message a subject and never uses an error color for news that is not a fault.

**Never lose a draft**: nothing typed or pasted disappears without being sent.
A draft over the limit is refused before the input clears, and stays; a picture that does not fit is refused out loud while the others stay.
A send the app did not take puts the words, pasted text and pictures back in an empty input; if the person has started a new draft, that draft is never overwritten and the unsent message waits for Up.

**Taking back**: for one minute after a message was sent, Up marks the recalled draft: "Replaces your last message" in `--text-xs --fg-3` over the field, and the hint ⏎ replaces · Esc sends as new; Esc drops the mark and keeps the words (`docs/composer.md` "Recall and a failed send").

## Under the board

This is the studio that keeps everything open.

The input is pinned by its bottom, `--space-9` above the floor and less in a short window (`docs/renderer.md`, "Short windows"), centered on the window or under the card's column where the views stand side by side (`../cards/CardStack.prompt.md`, "Side by side"), at most 560 px wide and never narrower than 328 px.
Where the rails would leave it less, they fold for it as they do for a card (`docs/renderer.md`, "Docked rails and the input's room").
The board and the card lift by half of its growth; the card's height cap shrinks by all of it, so the air between a tall card and the input never closes.
The lift eases over `--dur-fast` on `--ease-out`, and nothing moves under reduced motion; per-line growth itself is instant.
It is never drawn over a collapsed panel's header: with no card up it stands on the header, and while a card is up the header steps aside.
The notices hang under its foot, and it lifts only as far as the whole notice needs.

**The last turn**: the person's last two messages, each with the GM's reply, in a slot hung 10 px above the input's top edge, so they never move it.
A round is the person's words and the reply under them; the newest sits nearest the input, and the older 10 px above it at 50% opacity.
The person's words sit on the right in a soft grey bubble: `--fg-1` mixed at 8%, corners 11, 11, 4 and 11 px, padding 2 px by 8 px, `--text-sm` on a 22 px row, at most 75% of the width.
2 px below, the reply sits on the left as plain `--text-sm` on a 20 px row, at most 80% of the width, after the GM's mark: the GM's console at 14 px in `--accent`, 8 px before the words.
Each line is one line, cut after its last whole word with an ellipsis; resting on a cut line shows its whole text.
No quotation marks: the side says who said it.
A message of pictures alone reads "A picture".
A message round is 44 px, and the lane 108 px with two of them.

- **Rest and reading.**
  The newest round's words rest at 75% `--fg-2` mixed with `--fg-3`, its bubble at 4% `--fg-1`; hovering it or focusing its button brings `--fg-1` and 8% at once, and leaving restores rest.
  The older round lifts from 50% to full opacity the same way.
  Resting anywhere on the strip lays one `--bg-3` fill with `--radius-m` corners behind it, 6 px past it on every side.
- **A card round**, a card's button the person pressed or a line they typed under a card, is one 22 px row on the right: a 12 px card glyph and the card's title in `--fg-3`, at most 45% of the width, then the bubble, where a choice reads Chose “…”.
  Putting a card aside, a card taken down and a choice its author or its script made are not rounds.
- **Working.**
  While the GM works, the newest round's mark turns `--hot` over `--dur-fast` and three blocks on its screen light up one after another, with no other dots; it never hides a reply.
  A message with no reply yet shows the mark and "Working…" in `--fg-3` in its reply's place; a failed turn's words are `--danger`.
- **Motion.**
  A new round rises 6 px into place over `--dur-med`, the rounds that stay glide up over `--dur-med`, and the round pushed out leaves over `--dur-fast`; under reduced motion every move is a cut and the working mark stands still.
  The older round dissolves over `--dur-slow` after 15 seconds of visible reading time, its room stays empty, and the next message brings the round before it back.
  While a card is up only the newest round shows.
- **Pressing.**
  A press anywhere on a round opens the conversation at that round (`../cards/Conversation.prompt.md`), unless it ended a drag that selected words.
  Each round has one Tab stop, its reply line or a card round's title, a button with the focus ring and no other chrome.
- **Reverting.**
  For one minute after the newest message was sent, a revert icon stands just left of its bubble: Lucide's `undo-2` at 16 px in a 20 px icon button with no words, zero opacity until the round is rested on or focused, then `--fg-2`, and `--fg-1` on itself; its label on rest is "Revert your last message".
  A taken-back message draws "Reverted" in `--text-xs --fg-3` 8 px before its bubble, which drops to 4% with its words struck in `--fg-3`; its reply line says what the GM undid, or "Reverted before your GM read it".

## On a call

The call sits where the person talks and types.
The GM has no pose of its own for a call and keeps its listening face, and its working one while it works.
The accent is the call, ember only the GM at work, red only End, and a pressed Mute is neutral.

**Call button**: Lucide's `phone` in an `IconButton` at the end of the one-line pill, where Submit comes once there is something to send.
Its label is "Call your GM" with its key.
It is not drawn while there is a draft, while any field records, behind the first-launch gate or during a call.

**The row**: during a call the pill keeps its text line, wears the recording edge and grows by one 32 px row under it: End call (Lucide's `phone-off`, danger), the voice level, the time, and Mute (`mic`, or `mic-off` while muted), its two buttons 26 px.
The field stays open, its hint "talk, or type".
The time is `--text-xs` in mono, as a phone writes it (0:07, 1:02:09).
The voice level is 24 px tall and shows one speaker: the person's bars, which taper at both ends as dictation's do; the GM's one smooth line; or, while the GM works and nobody speaks, a flat `--hot` line with one dot crossing it.
"Connecting…" or "Muted · right ⌥ opens the microphone" stands in its place in `--text-xs --fg-3`; the second names the talk key and is "Muted" where there is none.
Mute keeps its name, and `aria-pressed` with `--bg-3` and a `--line-2` ring says it is on.

**The words**: each exchange of a call is one round, one bubble and one line, from the first sound to the answer and after the call; nothing swaps when it is recorded.
The bubble opens with the voice mark alone, its bars following the microphone, and fills as the words arrive.
Words are `--fg-3` while they may still change or no request took them, and the round's own ink once a request did; words added after a request join the same bubble in `--fg-3`.
While words arrive a line keeps its newest in sight and fades over 24 px at its start; once settled it shows its start with the usual ellipsis, one cross-fade over `--dur-med`.
The line shows the GM's answer, else Working while a request is open, else the voice's words in step with its sound, which stop at the last word heard when the person cuts in.
A button pressed by voice has its card row under the bubble that asked for it, 2 px below, in the same round.
The voice mark, Lucide's `audio-lines` at 11 px in `--fg-3`, stands before words the person spoke, and reads "Said on a call".

**The chip**: while something covers the message box, such as Settings or a maximized card, the top bar holds the call in a 26 px pill (`--line-2`, `--glow-accent`): a 7 px dot, the time, four bars that follow whoever speaks, Mute and End at 22 px.
"Connecting…", "Working…" or "Muted" stands in the bars' place; the dot is `--accent`, `--hot` at work, and hollow in `--idle` while connecting.
It is never drawn beside the row.

**The chip over other apps**: during a call held in the window, with cards over other apps on, the same chip shows alone at the top centre of the screen while another app is in front, display only: the dot, the time and "Connecting…", "Working…" or "Muted", on `--bg-1` with even padding, and no bars, Mute or End, since it takes no keys or clicks.

**In the card overlay**: the overlay's message box draws the same Call button, row and words; its notice for a missing live voice model keeps Open settings off with a note that it opens the window, and the one for a Mac whose microphone macOS has not asked about has Dismiss alone.

**A call that ended by itself**: one notice strip with a ghost Dismiss and one secondary button, such as "The call dropped." and Call again, which is off while a recording runs; a press that takes the notice down while it holds the keyboard leaves the keyboard in the message box.

**Keys**: every control is a Tab stop with the focus ring and is in command search; Esc never ends a call.
When a control goes away while it holds focus, focus goes to the field, or in the top bar to the control beside the chip.
**Reduced motion**: the bars rest, the voice mark's among them, a settling line is a cut and the working dot stands at the line's middle; only the time changes.
