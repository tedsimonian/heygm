# The first helper's task in the first-run record

The first-run record that `gm:app:first-run` and `gm:app:first-run:studio-word` answer adds one optional field: `firstHelperTaskId`, the first helper's task whose first on-stage card lets the first helper's note step aside.
The host clears `firstHelperTaskId` once that first on-stage arrival is decided, so a view reading the record sees the field go away.
A view from before ignores it, and the host takes the note down through the existing card stack snapshot.
