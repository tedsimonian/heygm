The GM - a red handheld game console whose pixel screen is its face.
```jsx
<Firstmate state="idle" size={300}/>       // null state, center stage
<Firstmate state="working" size={64}/>     // docked when a card has focus
```
This JSX draws a flat console for a mock-up.
The app's own is `src/renderer/src/character/cartridge/` (`CartridgeGm.tsx`, faces in `pixels.ts`), under the state machine in `src/renderer/src/character/machine.ts`.

**Nothing circles or orbits, and the console moves only when a cartridge leaves it, comes back, or a message lands**: it gives a little, like a pressed key.
Everything else is its face.

| Face | When |
| --- | --- |
| Resting, with a blink now and then | nothing is going on; its eyes follow the pointer |
| Listening | someone types or talks |
| Working | its own turn runs |
| Thinking | it shortens its conversation, or ponders |
| Asking | a cartridge has popped out for the person |
| Hello, wink, yes, star, sorry | a passing moment: the app opens, a kept note, a steer that reached a crewmate, finished work, a failed turn |

A passing face goes home on its own, and attention always cuts it short.
Its screen gains a star for each cartridge that comes home finished.
Reduced motion shows only the steady face: resting, listening or working.
It carries no words; nothing is written above it.
