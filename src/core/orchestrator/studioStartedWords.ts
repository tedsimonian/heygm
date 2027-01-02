/**
 * What the brief tells a helper on work the studio started itself
 * (`shape.internal_step`), for each deliverable: the person did not ask for
 * it, so its result goes to the GM and a card goes up only for what
 * only the person can give or a fact they should see. Served to the
 * helper's model in its brief, so it stays English.
 */

/**
 * The brief's line for a change the studio started itself
 * (`shape.internal_step`, an earlier task, the person's direction A with their
 * answer "Also a note when it finds something you should see"): the
 * GM's own, or since an earlier task one the app filed when a merge card listed
 * it. The person did not ask for it, so its helper puts up only what the
 * person must give or should see, and a drop or finish goes quiet.
 */
// i18n-exempt: served to the helper's model in its brief, stays English
export const FLEET_STARTED_CHANGE_WORDS =
  "The helpers started this work itself; the user did not ask for it. Show the user a card only for what only they can give - a merge click, a consent, a sign-in - or a note for something you found that they should see. Your report goes to the GM, and if this task closes without a merge or release, no note reaches the user.";

/**
 * The same words for an operation the studio started itself: its
 * effect and evidence go to the GM, and nothing waits on the
 * person's Got it for a step they never asked for.
 */
// i18n-exempt: served to the helper's model in its brief, stays English
export const FLEET_STARTED_OPERATION_WORDS =
  "The helpers started this work itself; the user did not ask for its effect. Put no outcome note up: report what took effect and its evidence to the GM. Show the user a card only for what only they can give - a consent, a sign-in, a choice of what they want - and a note only for a fact they should see.";

/**
 * The same words for an answer the studio started itself (an earlier task change 2,
 * the person's direction B): its result goes to the GM, a note is
 * only for a fact the person should see, and a decision only for what
 * only the person can give - never a next move the studio can take itself.
 */
// i18n-exempt: served to the helper's model in its brief, stays English
export const FLEET_STARTED_ANSWER_WORDS =
  "The helpers started this work itself; the user did not ask for its result, so your report is the answer and goes to the GM. Show the user a decision card only for what only they can give - a consent, a sign-in, a choice of what they want - and a note only for a fact they should see, naming who owns each thing still open. A next move you recommend goes in your report, not on a card.";
