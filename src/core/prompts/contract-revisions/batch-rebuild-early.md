# Rebuild a change on the open batch when it clashes

A plan, piece 1, from the person's ask that batches stop paying again and again to bring a large change up to date that never gets in; the person chose to start the repair early and never hold the next batch.
A change that clashes with the open batch, left out of it or found waiting in line, now has its helper told at once with the new helper `batch-rebuild` wake: the batch's pull request, branch and version, the changes it carries, and to declare the rebuilt push with `conflictRepair` giving that version as `newBase`.
When the batch merges before the rebuilt push, the person chose to let the first rebuild stand: the wake says to rebuild on the same version all the same, and the clashing version stays out of later batches until the rebuilt one arrives.
Its one home is that wake, sent once per version of the change and set of changes in the batch, and only while the person's merge approval is kept.
A kept merge whose change was told reads stop `queue`, and its text names its batch's version and branch to rebuild on, where it said before that nothing could be done yet; the GM does nothing new with it.
The prompt and the tools are unchanged, so the fixed context does not grow.
