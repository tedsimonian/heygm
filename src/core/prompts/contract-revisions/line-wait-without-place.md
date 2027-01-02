# A studio row's line wait without its place in line

An answer, fix A (the person's Start now): the GM's conversation folded every 13 to 20 minutes, and studio rows resent only because a heavy run's place in line moved filled about 7.5 percent of it.
The context block's studio line keeps `line_wait` with the computer and the time the run joined, and drops how many runs wait ahead of it, so a row changes when its wait starts, moves to another computer or ends, never when only its place in line moves.
`studio_status` still counts the runs ahead in `line`, and the `line-wait` wake still carries the count in its facts.
The GM's served prompt and tools are unchanged, so the fixed context does not grow.
