# A helper asks ahead for its job's integration calls

The third piece of an approved plan, built on the person's Approve and build (the job card's layout, "Answer in the footer").
A helper that knows the calls its job needs asks once before the first, through `heygm-integrations-axi ask-ahead` with up to eight rows, each an integration, an action, an example input in the action's own shape and a reason.
Nothing runs: the app checks each row as its call would be checked, answers a covered row at once, refuses an Off action or a reader's ask, and raises one card per task and connection whose ticked rows the person's Allow for this task keeps as task yeses.
The helper's integrations line now names the command and says the app's own approval card is the person's consent to use the integration; its one home is `HELPER_INTEGRATIONS_LINE`.
The consent passage (`RIGOR_SAFETY`) now says an integration's own approval card is the consent for using it, so a helper asks on no card of its own for that use; a direction or earlier yes still passes none of it (an earlier task's pick).
The `write-answered` wake gains the `allowed` outcome for a row asked ahead, which says nothing ran and that the calls inside it now run at once.
The GM's fixed context is unchanged: both lines are served to helpers only.

The altered served sentences, from `node scripts/served-sentences.ts`:

1. Helper prompt, kept (says all it did): "Covered uses are not re-asked; a write github_write would keep names the covering yes as its allowance, and integration approvals and browser handoffs still apply." now ends ": an integration's own approval card is the consent for using it, so ask on no card of yours for that use."

The script does not serve `HELPER_INTEGRATIONS_LINE`, which only a task with integrations carries; its sentence "Every action starts at Asks you: the app raises its own card with Always allow, Allow for this task, Only this time and Not now." is kept (says all it did) and now ends ", and that card is the person's consent to use the integration."
