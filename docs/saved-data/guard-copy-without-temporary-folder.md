# The guard's copy when the temporary folder is missing

The startup guard reads the history from a copy of the database in the system's temporary folder (`docs/saved-data-compatibility.md`).
Where that folder is missing or full, the copy goes in a folder beside the database instead, and is removed the same way (`snapshotOf` in `src/core/storage/db.ts`).
When neither place takes the copy, the start fails saying so, and never says that the data comes from a newer version, since nothing read it.
