# A merge card refuses its Merge while the branch holds unpushed commits

An earlier task reproduced a merge card whose Merge merged the pushed version while the task's branch held six newer commits nobody had pushed: the person asked for changes under the card, the helper committed them without pushing, and the card came back with its Merge at the older version.
The app now reads, after each helper turn, which commits the task's working copy holds past the version where the project lives (`TaskDelivery.unpushed`), and a merge card at that version takes its Merge off and refuses the click until those commits are pushed; the merge step reads them again right before it sends.

What the GM is now told:

- The `merge-card-behind` wake has a new case, `unpushed`: the card's version, that the task's branch holds newer commits up to the named version that were never pushed, that a merge would leave them out so the app took the Merge button off, and to revise the card under the same id once those commits are pushed and ready.
  The helper's copy of the wake tells it to push them and call show_merge_card when that version is ready.
- `studio_status` calls a passed review of one of those unpushed commits `a newer version than <sha> on offer that is not pushed`, where it said `an earlier version than <sha> on offer` before; an older pass keeps the earlier words.
- A merge the app sends - a click that waited for the helper's turn, a kept approval or an autonomy merge - reads the working copy again right before it goes out: commits past the approved version that were never pushed stop it with `Cannot merge yet: the task's branch holds <n> commits past <sha>, the version the person approved, up to <sha>, that were never pushed. Push them; a repair of the approved change is declared with check_change conflictRepair.`, and a kept approval waits as for a moved version.
  A merge sent with no approval reads the same against the version the pull request is at and is refused with `... the version the pull request is at, up to <sha>, that were never pushed. Its helper pushes them first, and the merge is of the version that push makes.`
- The kept approval's repair wait now holds for that cause too. The GM's note reads `The pull request is past the version the approval covers (<sha>), or the task's branch holds commits past it that were never pushed. Steer the helper to push any such commits and declare what changed.`, where it said only the first clause and `declare what changed` before. The helper's line adds `If the task's branch holds commits past that head that were never pushed, push them first.` before `Declare the repair with conflictRepair from that head.`

Homes: the wake, the `studio_status` line, the merge refusal and the kept approval's repair-wait words the host writes. No prompt or tool sentence is added, removed or altered, so no served sentence is marked.
The host reads only typed git facts (the working copy's checked-out tip and the commits between it and the pushed version); whether that version is ready to merge stays the helper's judgment.

The wake is sent only when a card falls behind this way, so the GM's fixed context does not grow.
