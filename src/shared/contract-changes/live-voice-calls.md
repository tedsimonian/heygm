A view may read and set the live voice model a call with the GM talks through (`gm:settings:live-voice`, `gm:settings:live-voice:set`), and give or remove the Gemini key it uses (`gm:live-voice:key:set`, `gm:live-voice:key:remove`), whose answers never carry the key.
A window may start a call (`gm:call:start`), send its speech (`gm:call:audio`), name the card in front (`gm:call:card`) and end it (`gm:call:end`); the call's state, the voice's speech and its words come back to that window or connection alone as the unnumbered live push `gm:call:live`.
A Secrets entry's `consumer` gains `live-voice`, for that Gemini key; a view whose hello lacks this change reads the entry without its `consumer`, as a key kept for a sign-in.
A person message, the last turn and the `user_turn` event gain an optional `spoken`, set on words spoken on a call; an older side ignores it and shows them as typed.
An older home answers none of the new requests, and an older view never asks them.
