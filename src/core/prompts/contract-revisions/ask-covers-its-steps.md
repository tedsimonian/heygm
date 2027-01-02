# The person's ask covers every step its effect needs

An earlier task investigated why submitting an app version for review asked the person again before each step after they had said to submit it, and why the resumed submission the next afternoon read like another version.
The helper's operation brief said the person's words authorize only the effects the goal names, nothing said their ask already answered a project's own "ask the person before each run" lines, and the GM's goal told it to ask if any confirmation was missing.
The person answered "Yes: your ask covers its steps, and a resumed card names your ask" on that investigation's plan card, and this revision builds that part.

What changed:

- The helper core (its one home for every task): the person's own words naming an effect, never a goal standing in for them when a task records no words of theirs, are their yes to every step that effect needs, including steps the project's own instructions say to ask them before; a helper asks again only for what goes beyond it, and for keychain or signing access, payments, writes outside the project and browser handoffs, which keep their consent rules. Its outcome note names the steps that ran under their ask.
- The operation brief (the builder's brief of an operation): its sentence "The person's words authorize only the effects the goal names." becomes "The person's own words naming an effect, never a goal standing in for them, are their yes to every step that effect needs, including steps the project's own instructions say to ask the person before."; its outcome note names the steps that ran under the person's ask. Its exceptions sentence is unchanged.
- The constraints description `spawn_helper` and `create_task` share (its one home for what the GM writes beside the goal, which the brief prints with it): "Add no ask, here or in the goal, for a confirmation the person's words already gave."
- The shared card authoring text (its one home for card openings, read by both): "A card that finishes or resumes the person's ask on a later turn than the one it started in, after a wake, check-back or wait, opens by naming that ask and when they made it."
- The builder's brief (its one home for when the person asked): a brief with the person's words says "This task was filed <weekday, date, time> (<zone>).", in the person's zone. Wakes carry no times, so a helper resuming the ask after hours reads when it was made here. A brief whose goal stands in for the person's words carries no such line, and neither does a review's.

`node scripts/served-sentences.ts` lists no removed or altered sentence in either fixed context; the operation brief is served per task and is not counted there, so its one altered sentence is marked here: "The person's words authorize only the effects the goal names." - dropped, replaced by the sentence above, which widens it as the person chose.
The helper's new consent sentence and the goal parameter's sentence join the protected sentences (`tests/helper-fixed-context.test.ts`, `tests/gm-fixed-context.test.ts`).

Cost: about 135 tokens on the helper's fixed context and about 45 on the GM's, both still under their budgets.
