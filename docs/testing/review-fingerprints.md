# Review records and fingerprints

A fingerprint of a text proves that someone looked at its current wording:
the served card texts' of `CARD_AUTHORING` and `HANDOFF` (`src/core/prompts/wording.generated.json`).
It is a generated file, so two changes to one text no longer clash on a value in a batch, and nobody edits it by hand.
What says the text was looked at is a record, a file each change adds under `src/core/prompts/wording-records/`, naming the lines it re-read:

```sh
node scripts/generate-review-fingerprints.ts --record "<what changed and why>"
```

The generator (`scripts/generate-review-fingerprints.ts`,
run bare) writes a new value only when every line that changed since the checkout left `main` is named by a record the changes since then added,
or,
where none changed,
a record read exactly the current words.
A line moved counts as changed, by each two lines whose order it swaps.
An edit or a move with no record, and an edit after its record, therefore keep their old value and fail.
The served texts are compared a sentence at a time against the sentence fingerprints `main`'s copy of `wording.generated.json` holds.
`--check`,
in `pnpm check` and the batch's first job,
also fails a changed text with no record,
whatever the generated file says;
it reads no record on a checkout without the history to where it left `main`,
and compares values only.
A record names lines,
not their places,
so an identical sentence added or removed by another change counts for both,
and where an added line sits is not named:
moving one after its record passes the generator.
The batch's first job runs the generator last (INF-17300's approved plan;
`docs/testing.md`,
"The swept batch"),
which writes a served card text's fingerprint only where each change to it recorded a re-read;
the job checks out the whole history for it,
without file contents.
