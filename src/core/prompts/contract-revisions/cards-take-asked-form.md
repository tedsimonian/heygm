# Any card takes the form the person asks for

An approved plan, part `cards-take-asked-form`, from the person's words: the GM's cards "should be able to pretty much do everything the helper's cards can do", interactive elements are not only for playable prototypes, and "I can ask for whatever I want, without us resorting to a few prescribed primitives".
The person answered the plan's optional question `unasked_form` with free-always: unasked motion may start on arrival and loop.
This reverses an earlier task's one pass on a press for every author, and the GM's static-only line that an earlier task added.

## What the GM is now told

The core's sentence "Never author an interactive UI prototype or a multi-option UI exploration with emit_card: an ask for a prototype, a mock-up or a try is a plan with a playable preview, relayed as the plan line says. Your own cards carry static SVG figures, and you draw them." now reads "Your cards carry anything a helper's can, scripts, motion, pictures and reads of app data included. A prototype, mock-up or try of a project's own screens is a plan with a playable preview, relayed as the plan line says."
A project's own screens stay a plan, since the GM reads no project source.

The GUIDES line names one more guide: "composition - before a card with its own script, style, canvas, picture, demo or app data read".
The guide (`GM_COMPOSITION_GUIDE`, the `composition` reader of `CARD_AUTHORING_PARTS`) holds the passages an earlier task kept out of every GM request, word for word as a helper reads them: the script line, moving figures, demos, pictures, the playable preview and a project's look and fonts.
It adds where a GM card's files and reads come from: a task's evidence folder the card names, and the reads and sql views `emit_card` declares (part `gm-card-reach`).
It also gives the demo and sound clip markup, which a helper reads only in its evidence paragraph, and the rule to write each live value as static markup too.
The playable preview's last sentence, "A preview ships nothing: scratch stays private in the working copy, and revise the same card as feedback arrives.", stays an answer task's alone, since the GM has no working copy.
An earlier task's savings stay: none of those passages reaches the GM's every-request prompt.

## What every author is now told

- One new sentence beside the runbook override: "The person's ask for a card's look, layout, motion or interaction overrides core authoring guidance; consent, host effects, footer buttons and frame limits hold."
- The script line reads "Any body may bring its own <style>, classes, <canvas> and an inline <script> (no src), which may add behavior, including gm.action(id, value) for a declared action, and loads nothing.", where it allowed only an inline script.
- The moving-figure passage opens "A figure moves only when motion shows what one still drawing cannot hold", where it said "plays only when a press shows", and "Motion runs on the person's press or drag, one pass, never on arrival and never in a loop;" now reads "Motion may start on arrival, a press or a drag, and may play once or loop;".
  Its reduced-motion clause adds that a loop or arrival motion rests on its resting markup when the duration tokens read zero, so unasked motion holds still for a person who turned motion off, as the app's own loops do.
- "Helper answers, plans, decisions and notes may include demos." reads "Answers, plans, decisions and notes may include demos.", since the GM reads it too.
- The project-look passage an answer task reads no longer grants a preview its own `<style>`, which the script line now grants every body: "It may bring its own <style>, classes, CSS lengths and colors, and data-* hooks for its script, and restyles every element it draws." became ", and restyles every element it draws with its own CSS lengths, colors and data-* hooks for its script." `gm.stage` stays the way a decision's settings are kept.

## Homes

- The GM's cards and a project prototype's route: the core.
- When to read the composition guide: the core's GUIDES line.
- The passages and the GM's file and read sources: the composition guide.
- The asked-form override, the script line and motion: `CARD_AUTHORING_PARTS`, read by every author.

## Cost

By the app's count (`estimateTokens`, four characters a token), the GM's fixed context grows by about 75 tokens, and a helper's prompt by about 65.
The composition guide is about 900 tokens, read only before such a card.

## Served sentences removed or altered

From `node scripts/served-sentences.ts`, marked.

A helper's prompt:

1. "An inline <script> (no src) may add behavior, including gm.action(id, value) for a declared action, and loads nothing." Kept: "Any body may bring its own <style>, classes, <canvas> and an inline <script> (no src), which may add behavior, including gm.action(id, value) for a declared action, and loads nothing."
2. "A figure plays only when a press shows what one still drawing cannot hold - ..." Kept, with motion in place of a press: "A figure moves only when motion shows what one still drawing cannot hold - ..."
3. "Motion runs on the person's press or drag, one pass, never on arrival and never in a loop; ..." Dropped on the person's answer free-always: "never on arrival and never in a loop" and "one pass"; it reads "Motion may start on arrival, a press or a drag, and may play once or loop; ...".
4. "Helper answers, plans, decisions and notes may include demos." Kept: "Answers, plans, decisions and notes may include demos."

The GM's prompt:

1. "Never author an interactive UI prototype or a multi-option UI exploration with emit_card: an ask for a prototype, a mock-up or a try is a plan with a playable preview, relayed as the plan line says." Dropped as a ban; the routing is kept for a project's own screens: "A prototype, mock-up or try of a project's own screens is a plan with a playable preview, relayed as the plan line says."
2. "Your own cards carry static SVG figures, and you draw them." Dropped, on the person's words; replaced by "Your cards carry anything a helper's can, scripts, motion, pictures and reads of app data included."
3. The GUIDES line: kept, with "composition - before a card with its own script, style, canvas, picture, demo or app data read;" added.

An answer task's preview passage (its brief, not a prompt): "It may bring its own <style>, classes, CSS lengths and colors, and data-* hooks for its script, and restyles every element it draws." Moved: the `<style>` and classes now sit in the script line every author reads; the rest reads ", and restyles every element it draws with its own CSS lengths, colors and data-* hooks for its script."
