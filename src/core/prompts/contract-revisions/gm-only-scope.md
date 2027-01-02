# The person scope is named GM only

An outside request asked for directions every helper reads, after its author kept one rule once per project because a direction for everywhere reached only the GM.
Planning it, the person chose to rename the scope first: "i would consider renaming the current \"everywhere\" to \"GM only\" to clarify".
The scope's stored id stays `person`; only its name changes, from "Everywhere, GM only" to "GM only".

What the GM is now told:

- `app_change`'s `direction` line says `add` takes scope `person` as GM only, which no helper reads, where it said only that no helper reads it.
- Its read of the current directions names a person-scope direction's `project` as "GM only" (`PERSON_SCOPE_NAME`, `src/core/knowledge/directions.ts`).
- The Standing directions block served on every turn (`renderDirections`, from `gmContext.ts`) names each person-scope direction's `project` the same way.

Home: the `direction` line of the app action catalog (`src/shared/actions.ts`); the read's and the block's name is the core's (`PERSON_SCOPE_NAME`), which is shorter than before.
The line is read when the GM looks up the `direction` action, not in its fixed prompt, so the fixed context is unchanged, and `node scripts/served-sentences.ts` lists no removed or altered served sentence.
