The person's own styles and color themes become one list kept by the GM's computer, in the rows that already hold them, and shown by every window.
`gm:settings:own-list:get` reads it, `gm:settings:own-list:remove` and `gm:settings:own-list:join` change it from any window, `gm:settings:own-list:set` replaces either half for the GM's own-style and own-theme lines, and the `gm:shell:preferences` push, whose look already carries the list, follows every change.
A view with this change joins its own list once, on its first connect to a home that lists it, keeps a copy of the home's list in its own look, and keeps only which style it plays and which theme it wears as its own.
A home with this change no longer saves the lists from `gm:settings:appearance:set`; its look still carries them, so an older build of it reads them as before.
A view without this change, or one facing a home without it, keeps its own list in its own look as before, and nothing is joined.
