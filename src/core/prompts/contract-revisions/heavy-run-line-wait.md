# A heavy run's wait in its line

An approved plan, part 1: a helper's heavy run can wait a long time in one computer's line, and nobody could tell how long.
The context block's studio line gains `line_wait`: the computer whose heavy-run line the task's run waits in, when it joined on the GM's own clock, and how many runs wait ahead of it.
`studio_status` carries the same fact as `line`, with the owner's latest time waited instead of when it joined.
The join time holds still across readings; a new estimate more than a minute away from it replaces it.
Both come from a fresh reading of that computer's line; the computer that owns the line counts the run's age from the join time it saved, so no two computers' clocks are compared.
The GM's served prompt and tools are unchanged, so the fixed context does not grow.
