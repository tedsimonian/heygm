# HeyGM's design system

HeyGM is a desktop app for making games: an agent harness and a software factory, drawn as a game studio on your desk.
The person brings an idea and the AI subscription they already have, and a team of AI agents designs, builds and tests the game with them, from the first sketch to launch day and the updates after it.
It runs on Windows, Mac and Linux, in a dark and a light look, with dark as the default.

The feeling is a good handheld game: **warm, calm, playful in its pictures and plain in its words, with one thing at a time on the screen**.
The studio is quiet until something happens, and the person has the last word.

This page holds what is the same on every screen.
A part's own rules are in its page under `components/`; read that page before you change the part, and change it with the part.
How HeyGM sounds is the app's `docs/voice.md` and `docs/voice/app.md`, and the word for each thing is `copy/Vocabulary.prompt.md`.

## The parts of the app

- **The studio** is Home: the GM's console in the middle of a circuit board, and one row of buttons under it, Resume, Play, Talk to your GM and New Game (`docs/renderer.md`, "The studio"; `docs/studio-stage.md`).
  It shows one thing at a time: a question or a problem as a card, else the board with one line of counts.
  Before there is a game, Home asks what game to make.
- **The GM**, short for game master, is the one agent the person talks to: a red handheld whose pixel screen is its face (`components/gm/Gm.prompt.md`).
  It plans the work and hands each job to a helper.
- **Helpers** are the agents that do the work, each named by its kind of job, such as "Art guy", and drawn as a cartridge (`components/gm/Helper.prompt.md`).
  A cartridge clicks into the area of its job, Game design, Story, Levels, UI, Sound, Art, Animation, Code, Tests or Release, pops halfway out when it needs the person, and goes into the case when its work is finished.
  **Nothing circles or orbits, and nothing on the board moves unless something happened.**
  The board grows with the work, and a computer the person adds stands at its edge, plugged in by a cable.
- **Cards, not chat.**
  The GM and its helpers ask and report with cards, one shown at a time (`components/cards/ResponseCard.prompt.md`, `components/cards/CardStack.prompt.md`).
  Speech bubbles are for messages between the person and the GM.
  A question or a problem comes forward as a card; news waits in Finished.
  A new card never takes the shown card's place, and a record of something already done never looks like a button.
- **The side place** is the one spot on the right where the chat, Activity, Tasks and the other panels open as tabs (`docs/renderer.md`, "The side place"; `components/panel/Panel.prompt.md`).
  It is closed until the person opens it.
  "Keep everything open on the studio" in Settings puts the message box under the board and the panels on a rail at each side instead.
- **The message box** stands at the foot of the chat, takes typing, voice, files and pictures, and never loses a draft (`components/voice/VoiceInput.prompt.md`).
- **The Roadmap** takes a game through eight steps: Idea, Prototype, Plan, Build, Demo, Polish, Release and New Game+ (`components/game/GameScreens.prompt.md`).
  It guides and never gates: every question can be skipped and every step opened again.
- **Story and Editors** hold the game's own world and its systems (`components/game/EditorsAndStory.prompt.md`, `components/game/GameParts.prompt.md`).
  An editor is made for one person's game from shared parts, so every editor feels the same.
- **The top bar** holds the game in use at its start, Studio, Roadmap, Story and Editors in the middle, and Panels, Find and Settings at the end.
- **Tasks** are the record of every piece of work: the Tasks tab, the task board and each task's own record card (`components/now/NowPanel.prompt.md`, `components/now/TaskBoard.prompt.md`, `components/cards/TaskRecord.prompt.md`).
  A task's key, such as `MOTH-12`, is a link wherever it stands (`components/core/TaskKey.prompt.md`).
- **Settings** has eight pages with at most six options on each before **More options** (`components/core/SettingsTabs.prompt.md`, `docs/settings.md`).
- **Devices**: the GM lives on one computer, and the person's other computers can control it, take work, or both (`components/devices/DevicesTab.prompt.md`).
  A computer goes by its own name, and one that does not answer is "out of reach", never guessed at.
- **The first launch** asks one thing at a time, with one filled button on each page, until an AI can answer (`docs/first-launch.md`).
  The questions about a first game follow.

## CONTENT FUNDAMENTALS
- **Voice:** `docs/voice.md` and `docs/voice/app.md` own it.
  In short: one fact in a sentence, everyday words, no figure of speech in a button, no cheering and no apology.
- **Casing:** sentence case everywhere, buttons included ("Add a game", "Talk to your GM").
  Micro-labels are uppercase with wide tracking.
- **Person:** the app calls the person "you" and the agent "your GM"; the GM and its helpers say "I".
- **Vocabulary:** the say / never-say table is the one home of the app's words (`copy/Vocabulary.prompt.md`), written for someone who has never opened a terminal.
  A technical name is allowed only where the person chose it, where it is the thing itself on screen in mono, or one click deeper.
  The table governs the app's own words, not what the GM and its helpers write, and it is never a banned-word list.
- **Numbers and data** are always mono (JetBrains Mono): allowances, percentages, prices, versions and keys.
- **Emoji:** never.

### A card's body

`docs/card-authoring.md` owns what an author writes, and `CARD_AUTHORING` in `src/core/prompts/cardContract.ts` is the text the models read; `components/cards/ResponseCard.prompt.md` draws the card around it.
This is the look of the body itself, and it must agree with both.

- **Order:** the answer in one sentence, the picture or drawing that carries it, one sentence beside each, then the questions.
  Reasons, steps, evidence and paths fold in a `<details>` whose `<summary>` names what is inside.
- **Type:** body `--text-base` / `--fg-2`; `h2` and `h3` `--text-md` or `--text-base` / `--fg-1` / weight 500; `h4` `--text-base` / `--fg-2`; `h5` `--text-sm`; `h6` the uppercase tracked micro label in `--text-xs` / `--fg-3`; `figcaption` `--text-sm` / `--fg-3`; links `--accent`.
- **Code and keys:** `code` and `kbd` are `--font-mono` / `--text-sm`; `kbd` is the keycap, `--bg-3`, `--line-1` with a 2px bottom edge, `--radius-s`.
- **A fold:** `details` is a `--line-1` / `--radius-m` panel whose `summary` is `--fg-1` / weight 500 with a `--fg-3` caret.
- **Pictures:** a picture never reaches past the body's width and shrinks whole to 360px tall, letterboxed on `--bg-1`, never cropped; `components/cards/ResponseCard.prompt.md`, "Figures and pictures", has groups and pairs.
  A click opens it large (`components/cards/PictureViewer.prompt.md`).
- **Something new** is a figure marked `data-gm-new`, which draws a **New** tag: `--font-mono` / `--text-xs` / `--fg-1` on `--accent-dim` with an `--accent` hairline and `--radius-s`, `--space-1` in from the figure's top-left corner.
- **Dark and light:** an element marked `data-gm-theme="dark"` or `data-gm-theme="light"` shows only in that theme, so a pair of pictures of one view swaps with it.
- **Text to take out**, such as an email to paste, sits whole in one block marked `data-gm-copy`: a `--line-1` / `--radius-m` box on `--bg-1` with Copy in its top-right corner as a `--text-xs` button on `--bg-2`, which reads Copied in `--ok` for 1.5s.
- **Drawings** are inline SVG written by hand, colored by tokens through `style` so they follow dark and light, with `--accent` on the one most important thing in each (`components/viz/Viz.prompt.md`).
  No shape is prescribed.
- **Motion** only where one still drawing cannot show it; every other figure stays still, and a moving one rests on its still markup under reduced motion.
- **A preview of the person's game or project** takes that project's own look, read from its source, and restyles every element it draws; the card's own words keep HeyGM's look.
- **Nothing loads from outside.**
  A body draws with what it carries and with the pictures, fonts and files the app keeps and serves itself.
- **The app draws its own facts** around a body, such as checks, what a button will send and what changed since the last look, so a body never repeats them.

## VISUAL FOUNDATIONS
- **Palette:** a warm, almost grey plum base (`--bg-0 #1a171d` dark, `#f3efee` light), mint for what is calm or chosen (`--accent #7fd8b5` / `#0f6b4c`), blue for work going on (`--hot #a3c2ff` / `#2557a8`), and one yellow main button with dark words (`--button-main`) per view.
  Large areas stay soft and nearly grey; strong color is only for the main button and small lights.
  Titles are never gold and no big area is a solid color.
  The calm family (accent, ok) and the working family (`--hot`) never swap, and `--danger` is only for what failed or is lost.
  Everything else is neutral gray.
  Light theme via `[data-theme="light"]`.
  **Themes:** a color theme lays its own values over every color token (the app's `docs/themes.md`), so the families hold in it too: its accent is calm, its hot is work going on and its danger is what failed, kept apart by the theme's distance checks.
  A view reads only the tokens and never names a color a theme would have to override; words on an accent fill use `--on-accent`, never a fixed dark.
  A theme sits on Dark or Light, its base, so a view that asks `data-theme` still gets one of the two.
  One accent at a time within each thing being read - a screen's chrome, and inside a card each figure on its own, so a card with several figures may light one element per figure.
- **Type:** Pixelify Sans for titles (`--font-title`, with `font-variant-ligatures: none`, since its "fi" joins into another letter; Handjet draws Vietnamese titles, which Pixelify Sans lacks), Onest for every other word (`--font-ui`), JetBrains Mono for data.
  The phone apps keep Space Grotesk.
  **The font choice:** Settings → Look and sound lets a person put any installed font, or the computer's own, in three places - the app (`--font-ui`), reading, what the GM and its helpers write on cards (`--font-text`, the app's face unless chosen), and code (`--font-mono`).
  The choice sets only each stack's face (`--font-ui-face`, `--font-text-face`, `--font-mono-face`), with HeyGM's own face after it for any letter it lacks, so every view follows by reading the tokens; a view never names a font outright.
  Previews drawn in a project's own look keep their own fonts.
  A layout never assumes a font's glyph width: a mono key hint reserves `--key-glyph`, which the window measures from the chosen code font.
  The greeting is `--text-display` at weight 600, card titles and headings are weight 600, and micro labels are `--text-xs`, uppercase, tracked +0.09em.
  **One line beside a dot or an icon centres its letters, never its line box:** in a one-line row (a panel header, a feed line), every run of words is trimmed to its letters with `text-box: trim-both ex alphabetic` - an uppercase title with `cap alphabetic` - so each run's x-height (an uppercase title's cap height) sits on the same centre as the dot and the chevron at every Size and screen density.
  A line box centred by its box puts the baseline where that font's metrics round at device pixels, so words drift below a mono age and the dot on a 2x screen.
  A trimmed run that cuts with an ellipsis clips only sideways (`overflow-x: clip`), so its descenders stay whole, and a row of trimmed runs keeps its height with a `min-height` of one line.
- **Spacing:** 4px scale, generous by default (`--space-5..8` between regions).
  Empty room is a feature: the studio keeps most of the window clear.
  Settings has two gaps, owned by `settingRows.tsx` (`SECTION_GAP` 32 above a section, `ROW_GAP` 12 between rows and from a label or intro line to its first row) plus `LABEL_GAP` 8 from a label to its intro line; a tab never writes its own.
  Settings' tabs stand in one column on the left of the page, the section beside them (`components/core/SettingsTabs.prompt.md`).
- **Direction:** every layout runs both ways, so a right-to-left language (Arabic, Hebrew) mirrors it.
  A side is named by its logical form - `margin-inline-start`, `padding-inline-end`, `border-inline-start`, `inset-inline-end`, `text-align: start` - never `left` or `right`; a box centred with `left: 50%` and `translateX(-50%)` mirrors to itself and stays physical, and a measured coordinate (a pointer's, a cartridge's) is never mirrored.
  The side place and the rails stay where they are, and the board is drawn the same both ways (the app's `docs/i18n.md`, "Right to left").
  A helper's words, such as a task's title, Now line and step names, sit in an element marked `dir="auto"`, so English in an Arabic window reads left to right and an ellipsis cuts its end, never its start; its lines still begin at the language's side, `text-align: left` or `right` under the panel's `:dir()` (`taskFacts.css`).
  A count read in order - a page count 2 / 6, a clock 0:01 / 0:03, a length 16,240 / 20,000, a picture's size 480 × 270 - sits in an element marked `dir="ltr"`, so it reads the same both ways.
- **Languages:** each translated language has a glossary in `copy/glossary/<tag>.md`: its register, its typography and one word for each term of the Vocabulary, so every translation of the app says a thing the same way (`copy/glossary/README.md`).
  Chinese, Japanese, Korean and Arabic take this computer's own typeface for their script after Onest and JetBrains Mono, with tracking at zero, and Russian takes it for Cyrillic with the brand's own tracking (`tokens/typography.css`).
- **Backgrounds:** the window is opaque on every desktop, the body painting `--bg-0` once; the app paints no other window-sized surface, gradient, texture or pattern.
  Pictures belong to the game and to the GM's world: the studio's board, the Roadmap's board, a drawn answer, a picture of the game.
  Panels stay chromeless on it and the voice input's shell is its hairline alone; cards paint solid `--bg-2` without blur; only modal overlays keep their own blur.
- **Cards in a row:** cards side by side share one height, titles and words start at the top, and the buttons stand on one line at the bottom, so the space between grows and the buttons never move with the length of the words.
  Mark the row `data-card-row` and the last part of each card, its buttons, `data-card-foot` (`src/renderer/src/design/cardRow.css`); a choice pressed as a whole has the row's height too.
  `tests/e2e/every-screen.spec.ts` names a row that breaks it.
- **Borders & cards:** 1px hairlines `--line-1`.
  Cards, stack peeks and card/thread pairs are solid `--bg-2`, with no backdrop blur, `--line-1` borders and the unchanged highlight/drop shadow.
  Legacy `--acrylic-*` names remain as material aliases.
  Frames stay transparent and the picture viewer is unchanged.
  Settings' boxes are solid `--bg-1`, one per row (`components/core/SettingsTabs.prompt.md`).
  No colored left-border accents.
- **Radii:** 6 / 10 / 16 / pill.
  The voice input is a pill at one line; taller, it keeps `--prompt-radius` (half its one-line height), never a larger one.
- **Accent edges:** an accent line that marks one thing - a tab's underline, the selected Settings tab, a row Settings landed on, an ask's or build row's edge, the lit quote - stays straight with square ends and never bends round a corner.
  A tab's underline is 2px under the words with no corner radius, as the project page's strips draw it; a card body's `[role="tab"]` has no radius for this.
  On a rounded box the edge is a bar of its own on the box's start side that stops one corner radius short of each end, never a one-sided border or inset shadow on the box, which follows its corners; a thin bar alone, such as a drop line, a change bar or a note's bar, has square ends too.
  An outline all round a chip or a chosen choice follows its shape and is not an edge.
- **Shadows/glow:** shadows are for depth only (dark, diffuse).
  Glow (`--glow-accent`) marks what is active, and nothing glows for decoration.
- **Motion:** 160 in place (`--dur-fast`), 360 for a surface (`--dur-med`), 700 for a dissolve (`--dur-slow`); the card stack, popovers, hover summaries and icon-button labels have their own moves below.
  Entrances and moves use `--ease-out`, the glide (`cubic-bezier(0.32,0.72,0,1)`); state and bars use `--ease-drift`.
  Paging with the arrows slides the next card in from the arrow's side as the drawing it replaces slides out the other way, `--move-page` (32px) over `--dur-page` (300ms), and the page number slides with it.
  A close takes effect at once and never waits: the card leaves the stack, and only its drawing drops away, `--move-drop` (10px) down to `--scale-stack` (97%), fading over `--dur-quick` (200ms).
  Meanwhile the next card comes forward from the stack's edge, `--move-stack` (8px) up and from `--scale-stack`, over `--dur-page`, and the peeks behind it move up one place; the last card drops away the same way.
  A card on an empty stage fades, rises `--move-arrive` (12px) and grows from `--scale-arrive` (98%) over `--dur-arrive` (420ms); any other replacement is one crossfade over `--dur-fast`; first paint is static.
  Popovers - the update panel, the Reduced motion panel and every row menu - grow from their button's centre, from `--scale-pop` (94%) over `--dur-quick`, and fade out over `--dur-popover-out` (120ms), inert while they fade.
  A hover summary slides `--move-summary` (8px) out from what it describes over `--dur-quick` while its hairline draws; resting on another row, key or helper while one shows, or within 300ms after it went, moves it there at once; letting go fades it over `--dur-summary-out` (100ms).
  An icon button's label is drawn by the app, never the native title, for the pointer's rest and the keyboard's focus alike: the first waits `--delay-label` (500ms) and fades in, the next moves over from its neighbour at once, and leaving or a press takes it away at once.
  While it shows, it stays beside its button when the button moves under it, as when a value beside it refreshes and the row wraps, with no motion of its own.
  Animate opacity and transform; the sole geometry exception is replacement-only card-shell height over `--dur-med`, after initialized destination-width drawing, without scaling content or tweening width.
  Never animate same-entry growth, new blur or perpetual UI motion, and never bounce; state commits immediately and never waits for motion.
  The text cursor blinks for 10 s after the last key, press or move of focus, then holds steady until the next one (`app/caretBlink.ts`).
  The ambient sound control alone may move while music plays: its four bars rise and fall slowly with the music, each band against its own recent range, at the same height at any volume above zero, stop while hidden or quiet, and hold still under reduced motion.
  The shared `tokens/effects.css` rule zeroes every duration token under reduced motion in the shell and every frame, so each move above is a cut, and a summary opens after the beat and closes at once.
  Only opacity-only fades of 160 ms or less may opt in with `--dur-fade` (160 ms), which stays nonzero; drift, size and blur transitions stop.
  Frame bodies share the stylesheet; an author’s own scripts are untouched.
  The board moves by its own rules and holds still under reduced motion (`docs/studio-stage.md`); UI chrome never bounces and never spins.
- **Expand arrows:** a row that opens in place ends with its expand arrow, the last control at the line's end after its buttons and ⋯ menu, as side panel headers, Tasks groups, the Models heading and Settings' integration rows do; a fold's leading triangle, such as a card section's or a `details` summary's caret, stays at the start of its line.
- **Hover:** background lifts one step (`--bg-3`) or opacity 0.8→1; text stays put.
  **Press:** no shrink; background darkens slightly.
  **Focus:** `--focus-ring` (hairline + soft glow), never a browser-default outline: the window and every frame draw it on whatever the keyboard reaches, over a selected row's tint rather than in place of it, and a part of the window F6 lands on (a panel's list, the shown card whole, Settings' tabs) draws it too; whatever an edge would cut draws `--focus-ring-inset`, the same hairline and glow turned inward: a card's body, which the card clips, the Activity list and a Tasks row or group header, which span the frame, and the Models heading, which its disclosure clips.
  Never write `inset var(--focus-ring)`: `inset` turns only the first shadow, the hairline, inward, and the edge still cuts the glow.
  **Facts shown on rest:** a fact the app shows on rest - a mark's meaning, a reset time, the exact time behind a short age, why a chip cannot be pressed, words cut short - is drawn in the icon button's label (`--bg-2`, a 2px `--line-2` border, `--radius-m`), never the native title, for the pointer's rest and the keyboard's focus alike.
  The element that holds it is a Tab stop of its own (words cut short only while cut), and its accessible name or description carries the same words, because the label is hidden from assistive technology (`docs/keyboard.md`, "Facts shown on rest").
  Words cut by `text-overflow: ellipsis` or a line clamp get that label by themselves; never cut a line with no ellipsis, and words cut in code name the whole in `data-whole-words`.
  A control that cannot be pressed for a reason is marked off rather than disabled - dimmed, still a Tab stop, its reason on rest and as its description - and a fact that sits inside a control rides that control's focus and description.
- **Personal details on screen:** an email address, a network address written as numbers or a key never draws in the open while Show personal details in Settings is off, so a screen share, recording or stream shows none (`docs/private-details.md`).
  Draw them as ordinary text and the window's pass covers them with a bar; a new surface that draws outside the DOM's text, such as a canvas, a native list's option or a system notification, hides them itself, with a stand-in (Email 1, Email 2) where two must be told apart (`PrivateText`, `withStandIns`).
  Names, computer names, user names and folder paths stay drawn, and pictures stay as drawn.
- **Controls:** a dropdown, checkbox, radio, slider and scrollbar take their one look from the app's `design/controls.css`, in the window and in every frame: write the plain element and set at most its width, never its border, fill, padding or font.
  Controls stand 40px high (`--control-height`; 52 for a screen's one main field or button, 34 for a small button) with a 2px outline, `--control-line` at rest and `--control-edge` under the pointer or open, on `--surface-input`.
  A dropdown opens a list on `--bg-2` with 36px rows, its chosen row on `--accent-dim` with a pixel tick; each group is a box of its own under a name band (`components/core/SelectGroup.prompt.md`).
  A choice among a few that fit on one line is GroupedPills rather than a dropdown.
- **Transparency/blur:** overlays use `--blur-overlay` over `--bg-0` at ~80% opacity — used only for modal-level surfaces.
- **Data viz:** thin 2–3px bars, mono numerals, semantic pace colors; no chart junk.

### Long developer lists

Observe keeps its existing two-pane layout and token styling.
Long transcripts and lists of helpers mount only the viewport plus a small overscan, with measured variable-height rows rather than clipped text or fixed-height guesses.
Scrollers persist across updates.
Reading history stays anchored to the same row when data or width changes; streaming follows the bottom only while the reader is there.
Every group keeps its worded heading.
Windowing adds no animation or new chrome, and keyboard selection must still reach offscreen sessions.

## ONE WINDOW ON EVERY DESKTOP

The app is the same app on a Mac, on Windows and on Linux: one window, with the same tokens, type, cards, figures, motion, buttons and Settings rows.
Never draw a screen, a control or a surface that only one system has.
Only what the system or its keyboard decides differs, as listed here (the app's `docs/architecture.md`, "Desktop platform facts", owns which system gets which).
What differs is decided by the system, never by the person's choice of desktop: Ubuntu, Fedora, Arch, Omarchy and NixOS read the same.

- **Keys:** a Mac takes ⌘, and Ctrl takes its place on Windows and Linux in every key the app gives.
  Ctrl+K searches commands, Ctrl+L goes to the main message, Ctrl+, opens Settings, Ctrl+Shift+[ and Ctrl+Shift+] page the cards, and Ctrl+Plus, Ctrl+Minus and Ctrl+0 change the size.
  The message box's Mac-style Control keys (Ctrl+U, Ctrl+K, Ctrl+W, Ctrl+Y and Ctrl+P) are off, so Ctrl+K is search everywhere; ↑ still brings back the last message, and Ctrl+Z and Ctrl+Shift+Z or Ctrl+Y step through the field's own undo.
  Ctrl+Q quits HeyGM and Ctrl+W closes the window.
  A Linux desktop keeps the Super key, Ctrl+Alt with a function key or T, Alt+F4, the editing keys and the input method's keys for itself, so Keyboard settings refuses them and says which job each keeps.
- **Key words:** a key reads as Linux writes it, in words joined by `+`, modifiers in the order Ctrl, Alt, Shift, Super: `Ctrl+Shift+L`, `Ctrl+,`, a two-key shortcut `Ctrl+K S`.
  Named keys read Esc, Enter, Tab, Backspace and Space, and the arrows keep ↑ ↓ ← →.
  It sits in the same mono `KeyCap` and after an icon button's words exactly as `⌘,` does on a Mac (`Settings Ctrl+,`).
  Words that name a key elsewhere follow it: "Ctrl+Plus and Ctrl+Minus change the same size", "Hold Alt as you drop".
- **The dictation key:** right Ctrl by default, because right Alt types accented letters on many Linux keyboards; the choices read right Alt, right Super and right Ctrl, and the key cap shows `Ctrl`, `Alt` or `Super`.
  The input's placeholder names it: "type, or press/hold right Ctrl to talk", and an input too narrow even for "press/hold right Ctrl to talk" reads "hold right Ctrl to talk".
- **Dictation without a graphics card:** a Linux computer with no graphics card speech can run on has no dictation, as on a Mac without one: the placeholder reads "message your GM", the key does nothing, and nothing says why.
- **Window controls:** the same on every desktop: the window has no system title bar, and a Mac's colored buttons are not drawn.
  The top bar keeps its 52 px, its drag and its 16 px left edge.
  Its right end holds the window controls: three neutral 32 px `IconButton`s, 6 px apart like the top bar's other buttons, Minimize (Lucide `minus`), Maximize or Restore (Lucide `square`, or `copy` while the window is maximized) and Close window (Lucide `x`), 16 px from the window's right edge and `--space-3` past the app's own buttons.
  Each draws its label under it like every icon button, takes Tab in the top bar's order after the Settings gear, and draws the focus ring.
  They float over everything the window shows, the picture viewer and command search included, and every surface that covers the top bar clears them at its right edge.
- **Menus:** the window has no menu bar; a Mac also shows the app's menu at the top of the screen, as it does for every app.
  Settings is the gear and Ctrl+,; Keyboard settings, Reset all keys and What's new are in Settings and command search.
- **Closing the window:** the GM and its helpers keep working.
  The app's icon stays in the desktop's top bar while HeyGM runs: the logo, without a tile behind it, and pressing it opens the window again.
  Its menu holds Open HeyGM and Quit HeyGM, in that order; opening HeyGM again from the desktop's app list also opens the window.
- **Settings:** Start at login stays, with the same words, and writes the desktop's autostart entry.
- **The system's settings:** a line that sends the person to their settings names the desktop's, never macOS's.
  The Reduced motion panel ends "To change it, turn animations back on in your desktop's accessibility settings."
  The microphone line ends "Turn it on in your desktop's privacy settings."
  There is no Open System Settings button, because no desktop gives the app one page to open.

## Disk-image installation

The Mac installer window is a cartridge going into the console: the app lies on a yellow cartridge's label, and Applications is on the screen of the GM's red console.
The window is 600 by 360 points; Finder centres the app at (140, 190) and the Applications shortcut at (460, 190), 96 pt icons with 13 pt names.
The headline "Let’s make a game" is in Pixelify Sans 600, and the other words are in Onest.
Finder draws icon names in black over a background picture and never swaps the picture in dark mode, so the label and the screen are both light and hold the icon with its name.
One arrow of pixel blocks runs from the cartridge to the console over "Drag HeyGM to Applications"; the foot line says to open the installed copy and eject the image.
The window has no wizard, license dialog or motion, and its title is just "HeyGM".
The artwork source is `packaging/build/dmg-background.svg`, with the look's light colors written out because the picture is the same in every theme.
`scripts/render-dmg-background.mjs` renders it with the skill's own fonts to `dmg-background.png` and `dmg-background@2x.png`, which the disk image joins into one Retina picture.

## ICONOGRAPHY
- **Icon set:** [Lucide](https://lucide.dev) via CDN (`lucide` UMD), stroke 1.5, sized 14–18px, colored `currentColor`.
  Chosen for its thin, even stroke that matches the wireframe character.
  Used sparingly: controls on the voice input (x / check / arrow-up), card actions, settings rows.
- **Services' logos:** the one exception to the set, only on Settings -> Integrations' connect chips and only where the owner's rules allow it (`components/core/ConnectChips`, "Logos").
- No icon font, no emoji, no unicode-as-icon (except keybind glyphs ⌥ ⌘ ⇧ in KeyCap, which are legitimate keyboard symbols).
- **Logo and app icon:** the GM's console, a red handheld with a smiling pixel face and a yellow cartridge in its top.
  The drawing is `website/public/favicon.svg`, 64 by 64 with a see-through background.
  Windows, Linux and the Linux top bar show the console alone, so it stays as large as it can at 16–24 px, where the face still reads.
  A Mac shows `assets/app-icon.svg`: the same console on a cream tile, 74% of its width.
  The source is a square 1024 base; `scripts/render-app-icon.mjs` scales it into an 824px rounded body (185px radius) with a 100px transparent margin. macOS 12–15 draw the supplied shape; macOS 26 normalizes it with the system squircle.
  Do not depend on the system mask to shape the legacy icon.
  Android's adaptive icon keeps its proportions with the tile filling the 72 dp a mask shows, so the mark stays whole in every launcher's shape; a themed icon is the mark alone in the launcher's one color, its two rings and dots alike.
- The GM and the helpers are drawn as pictures on the board, never as icons of the set.
- **Wordmark:** "HeyGM" in Pixelify Sans, beside the console.

## Index
- `SKILL.md`: where an AI helper starts.
- `tokens/`: colors, typography, spacing, effects, fonts and the rails' width, as CSS.
  The app's copy is `src/renderer/src/design/tokens/`, and `look/apply-look.mjs` writes a new look into both.
- `_adherence.oxlintrc.json`: the checks that keep raw colors, raw sizes and made-up props out of the app's code.
- `copy/`: the Vocabulary and one glossary for each language.
- `assets/`: the fonts and the app icon.
- `components/gm/`: GM, Helper, ActivityFeed.
- `components/game/`: GameScreens (New Game, the Roadmap, a step, a question, the cost), EditorsAndStory, GameParts (the parts an editor is built from).
- `components/cards/`: ResponseCard, CardStack, CardThread, Conversation, TaskRecord, TaskHelper (a helper's own session), TaskBrowser, PictureViewer, FileViewer, SharePanel, PanelCard.
- `components/voice/`: VoiceInput, the message box and a call.
- `components/now/`: NowPanel (Tasks) and TaskBoard.
- `components/panel/`: Panel, the pieces every panel is made of, and where a panel stands.
- `components/core/`: the controls, such as Button, IconButton, Input, Switch, GroupedPills, SelectGroup, TabStrip, RowMenu, KeyCap, StatusDot, Badge, InfoMark, WordCard, Blocks, ViewControls and QuestionSheet; and the pieces around them, such as SettingsTabs, CommandSearch, ConsentDialog, UpdatePanel, TaskKey and ProjectFocus.
- `components/devices/` and `components/machines/`: the person's other computers and phones.
- `components/projects/`, `components/integrations/` and `components/secrets/`: Your games, connections, and keys and sign-ins.
- `components/quota/` and `components/usage/`: AI accounts, models for jobs, and what was used.
- `components/knowledge/`: KnowledgeBrowser.
- `components/viz/`: how a drawing belongs in the app.

## Fonts
- Fonts: Pixelify Sans, Handjet, Onest, JetBrains Mono and the phones' Space Grotesk as woff2 binaries are vendored in `assets/fonts/` (SIL Open Font License 1.1); `tokens/fonts.css` declares local `@font-face` rules.
  "HeyGM Signs" (Inter, Noto Sans Symbols 2, Noto Sans Math) stands after every face and draws the arrows, key pictures and other signs a face lacks, so a new sign is added there before it is used (`docs/fonts.md`, "Signs").
  Pixelify Sans is our changed copy: its C, B and 2 are redrawn, since they read as O, 8 and S. Regeneration instructions are in the header of that file.
- Icons: components draw their icons inline; nothing loads Lucide at runtime.
  Production code should depend on the `lucide-react` npm package (bundled at build time), never the CDN.
