The GM - a red handheld game console whose pixel screen is its face.
`src/renderer/src/character/cartridge/` draws it: `CartridgeGm.tsx` on the studio, with the state machine in `src/renderer/src/character/machine.ts`, and `GmPortrait` as one still picture for a tray or a page that says one thing.

```jsx
<GmPortrait face="rest" width={96}/>
```

The faces are `drawFace` in `src/shared/gmFace.ts`, 32 by 22 dots, so every place shows the same ones.

**Nothing circles or orbits, and the console moves only when a cartridge leaves it, comes back, or a message is sent to it**: it gives a little, like a pressed key, for 260ms.
Everything else is its face.

| Face | When |
| --- | --- |
| `rest`, with a blink now and then | nothing is going on; its eyes follow the pointer |
| `listen` | someone types or talks: wide eyes, and nothing on the screen moves |
| `work` | its own turn runs |
| `think` | it shortens its conversation, or ponders |
| `ask` | a cartridge has popped out for the person |
| `hello`, `wink`, `yes`, `star`, `oops` | a passing moment: a greeting, an idle moment, a short yes, finished work, a failed turn |

A passing face goes home on its own, and attention always cuts it short.
Reduced motion shows only the steady face, still: resting, listening, working or asking.

The GM stands in the exact middle of the board; with nobody out it stands alone, with no board.
The screen carries no words.
A few words stand beside it on what it does with a message, "Reading your message", "Working", "Writing back" and then "Answered you", on a 32px `--bg-1` plate that opens the chat (`docs/renderer.md`, "What the GM says").
They never hold the answer.
A portrait is hidden from assistive technology, so the words beside it say the same.
