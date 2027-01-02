# Starting, playing and answering a game's questions

- `inf:game:play` opens a game for the person on the first mate's own computer, by its project's id, and may name the task whose own build to open.
- `inf:game:playable` says whether there is something to open.
- `inf:game:look` reads what an existing folder holds, and `inf:game:picture` reads one of a game's added pictures as base64.
- `inf:game:look-art` reads what a folder of the person's own art holds: file names, a count of the rest, and a few pictures as base64.
- `inf:game:fresh-choices` asks the person's own model for new answers to one question.
- A game's view and its listing may carry `playable`, and its journey carries `own` (answers in the person's words) and `played`.
- An older home has none of these requests, so a newer window shows no Play button and no new choices there.
- A card's body tells the window its question pages (`pages` in its answers) when the window asks for them with `form.page`, and shows the page a `page` message names; a phone that does not ask sees the whole body.
- `inf:game:add-picture` takes a pasted file (`name` and base64 `data`) in place of a path.
- In a journey, a `build` step that is active may carry `at`, the moment its round began.
