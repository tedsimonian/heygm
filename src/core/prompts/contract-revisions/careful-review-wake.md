# Careful work committed with no review open wakes the GM

The person's "Start now" on that card.
A Careful builder committed its fix and reported it ready for its review while a notice it had already heard sat on its queue, so the report was sorted routine and nobody started the review for 31 hours; the host starts no Careful review by itself.

What the GM is now told:

- A report wake on a Careful task whose branch holds commits of its own at a version no passed review covers, while no review of the task is open, says so: "It is Careful work committed at <sha>, and no passed review covers that version and no review of the task is open; the host starts none by itself, so start its review with review_of at that version." That report wakes the GM (`careful-unreviewed`, docs/report-sort.md row 0e).
- The builder's row in its studio status and context block reads "waiting for its Careful review: committed at <sha>, no review open and no pass covering it".
- The care guide's review sentence names that wake beside a builder's own ask: "When a Careful builder reports its work committed and asks for its review, or its report wake says its Careful work is committed with no review open, spawn_helper with review_of naming that task and the user's words".

A Careful helper's careful-change skill now tells it to ask the GM with needs_gm to start the review of its committed version; that is the helper's text, not the GM's.

Home: the wake sentence is the report wake's only and the status line is the studio status's only; the care guide's sentence keeps its one home.
The core and the tool descriptions are unchanged, so the fixed context does not grow.
The host reads only typed facts: the task's care, the commits its branch holds of its own, the review record, and whether a review of the task is open.
