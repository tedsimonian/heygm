# A failed batch check gets no Merge anyway

Piece 2 of the person's approved in an earlier task plan: a merge card that goes up after the project's queue sent a change back shows the queue's own words in a Batch check cell, counts only the pull request's own checks, and offers no Merge anyway beside a failed batch check, since no checks override passes the queue.
When the person's kept merge approval waits on the checks because the queue failed or sent back that version, the GM is now told so beside the wait (`FAILED_BATCH_NOTE`, carried by `keptNote` through `queueWarning`): never offer or ask for Merge anyway on it, and the helper either fixes the cause in a new version or answers a send-back of a version that already holds the fix with check_change's answered verdict, after which the host marks it waiting for the queue again.
The rule's one home is that wait's words; the core and the tool descriptions are unchanged.
The fixed context does not grow: the words ride only that wait's outcome.
