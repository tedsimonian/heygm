# The question before a game's pictures

- A game's memory and its change carry `pictures`, the person's answer to pictures of a game while it is built; absent means they were not asked.
- The push `gm:game:memory-changed` carries the whole memory each time it changed.
- `gm:game:allow-pictures` has a Mac ask for its own permission, and only the home's own window may call it.
- A diary carries `systemAsks` while only the Mac's permission is missing, and `taking` while a picture is being taken.
- An older home takes pictures without the question and refuses the answer, so a newer window says that it could not save.
