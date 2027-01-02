The screens that take a person from an idea to a released game (`docs/game-path.md`; code in `src/renderer/src/game/`, looks in `gamePath.css`).
They stand over the studio in one column, 1,240 wide at most, and guide without gating: every question can be skipped and every step opened again.
Titles and subtitles are `--font-title`; panels are `--radius-l`, boxes inside them `--radius-m`, and what can be pressed has a 2px `--control-line` edge and words.
What only tells something is a `Mark`: a flat 24px label with a 12px pixel icon and a word, `--ok` for done, `--warn` for the person's turn, `--accent` for a helper at work and `--fg-2` for the rest, so color never says it alone.
A box has one primary button (`--button-main`, yellow in Dark and Light); Back, Skip and the other ways are secondary.

**The start** (`StartHome.tsx`; New Game opens it, and Home shows it until there is a game).
Centered, at most 660 wide: the GM's console, "What game shall we make?" at 28 to 40px, one `--fg-2` line, one text box, then "Start from an idea" (primary) and "Start from an existing game" side by side at size lg, and a ghost "Help me find an idea".
Files stand above the box as small framed chips with a 52 by 30 picture.
In a window under 760 high the console shrinks to 200 wide, so the box and both buttons stay in sight.
Each next question is a sheet in the same place, at most 760 wide, on `--bg-2` with a 2px `--control-edge` border and `--shadow-2`; focus goes to its first choice and Escape closes it.
The last sheet, "Shall I make this into a game?", shows the idea as a quote, its files, the cost note and "Yes, start this game", beside "No, just talk" and Back.

**My games.**
"Keep going with a game" stands under the start: two columns of tiles, each a name over its step in `--text-sm`; a game that cannot be read says why and is off.
"My games" beside an open game's name leads here, and shows only with more than one game.
On Home, one row over the message box holds the game's name with its step as a small `--bg-3` badge, one button that says what is true now, a green Play when there is something to play, and New Game apart at the end.
The button is primary when it is the person's turn or a step is next ("Your turn: show your demo", "Next step: Polish"), and secondary with a blue lamp while helpers work ("See what's being built"); a long name is cut, never the button.

**A text box.**
One frame holds the words and its 40px round-cornered icon buttons: a 2px `--control-edge` border, `--accent` while it has focus or a file is over it, `--radius-l` and `--surface-input`.
It grows with its words up to 208px or 40% of the window, then scrolls; text over the limit stays, and a `--danger` line says so.

**The Roadmap** (`RoadMap.tsx`).
Eight steps, Idea, Prototype, Plan, Build, Demo, Polish, Release and New Game+, as cartridges on a circuit board; its colors are its own, the `--map-*` names in `gamePath.css`, and stay the same in every theme.
A light green wire is lit as far as the person has come, a dotted copper way leads from Demo back to Build with the round's number, and the GM's console stands on the step they are in.
Each step is a 132 by 136 button with its cartridge, name and Mark; the current one has a yellow border and "You are here", the next says "Up next", and later ones are only dimmed.
On the board, hover lifts a step 3px and a press sinks it 3px.
From 1,000 wide and 700 high the board stands beside the page at 520 wide and stays in sight; smaller, or over a question, the same steps are one strip on top, and under 700 wide two rows of four with no wire.
When a step ends, the wire and the console move once over `--dur-slow`; reduced motion makes it a cut.

**A step's page** (`StepPage.tsx`).
The step's name, one line on what it is for, and a 112px console at the end that is busy while helpers work.
What matters now is one box (`Now`) on `--bg-2` with a 2px border that says whose move it is: `--warn` the person's, `--accent` the helpers', `--ok` done, `--control-line` anything else.
Its head has a 40px badge in that color, a title, one small line and a Mark; its choices follow, and its buttons sit under a 2px line that sticks to the window's lower edge when the box is taller.
While helpers work it says "You can leave.
I call you when it is your turn."
Under it each other thing is a 48px row of a 36px badge, bold words over a small line, then a Mark and its button.
Then the step's choices, all in sight and never folded: a framed row for each answer with a secondary small Change, and borderless `--bg-2` buttons for the questions without an answer, under one line that says the GM chooses until then.
"Go on without this step" is the last button of the step the person is in.

**A question** (`Question.tsx`).
Its small step and "Question 2 of 4" in `--text-sm`, the question as the title, one `--fg-2` line on why, the answers, then Back, "Help me choose", "Skip for now" and Continue in a row that stays in sight.
Answers are tiles in 2, 3 or 4 columns, 2 when the page is under 760 wide: at least 60 high on `--bg-2`, `--bg-3` on hover, an `--accent` edge when picked, the native control kept for its keys and its name.
A drawn answer has its 16:9 picture above its words, drawn by the app in the style or colors it stands for; "My pick" is an `--accent` pill that never picks for the person.
Under them "Describe my own" opens a box in place, and "None of these.
Show me new ones" adds new tiles under "New ones, made for your game".
A helper's questions come as a card, one at a time (`docs/card-authoring.md`, "One question at a time"): a row of blocks shows how far, tiles hold a drawing over its words side by side while they fit, the picked one gets the `--accent` edge, and the button says what it takes, such as "Use “{choice}”".

**The cost note** (`CostNote.tsx`).
Every button that starts paid work by itself has it above, on `--accent-dim`, padded `--space-3` by `--space-4`: which account pays, what such work cost before (the person's own games first, then our tests), and in bold the amount at which the GM stops and asks, with a small secondary "Change this amount".
It leaves out what it cannot read and never guesses.

**The smaller change** (`SmallChange.tsx`).
"What small thing should change?", a one-line text box, a secondary "Make this change" at size lg, and a small line that sends anything big to the GM.
The button is off until there are words, Enter makes the change, and the work then stands as a row on the same page.

**The corner card** (`app/work/GameCorner.tsx`).
While a game is built it stands in the studio's lower right corner, 356 wide on a card's surface, above the floor's buttons and clear of the line under the board.
It starts as the question "Would you like to get picture updates?", with "HeyGM will take screenshots of your game's window" in bold and two buttons that share one row; a Mac then adds its own permission as a second step.
After a yes it holds the newest picture, a status line that says "Taking a screenshot now" while one is taken, and the "Picture updates" switch.
"Hide" at the top makes it small, and the same place in the line under the board brings it back.
