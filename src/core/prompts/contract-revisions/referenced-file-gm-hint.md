# Referenced file hint in the GM's copy of a message

Task earlier task (from an approved plan, part 3: `big-files = reference`).

When a person message, card reply, or card choice carries a non-picture file over 25 MB up to 1 GB (or a file that does not fit the 25 MB kept-file budget) by reference, the GM's copy carries `[attached file: <name>, <size>, stays on <computer>: <path>]` followed by one served hint line (`REFERENCED_FILE_GM_HINT` in `src/core/overflow.ts`): it cannot open attached files, and a helper started or steered from the message gets brief instructions to copy the file from its computer.

- One home: `REFERENCED_FILE_GM_HINT` in `src/core/overflow.ts`, stripped from helper-facing copies by `withoutGmHint`.
- Fixed context growth: 0 tokens (emitted only on messages that actually carry a referenced file).
- Speaks for every project; names nothing specific to this repository.
