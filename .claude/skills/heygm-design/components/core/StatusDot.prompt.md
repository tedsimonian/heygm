An 8px square status lamp for a dense list row, replacing a per-row Badge.
```jsx
<StatusDot tone="ok" label="signed in"/>
<StatusDot tone="ring" label="signed in · no reading yet"/>
```
Tones, each named for what it says and drawn in its token:

- `ok` (`--ok`): signed in with a reading, or all is well.
- `ring` (hollow, a 2px `--fg-3` line): signed in and nothing read yet, so not measured, rate limited or unavailable.
- `warn` (`--warn`): a last known reading gone stale, or something waits on the person.
- `danger` (`--danger`): sign in again, or it stopped.
- `idle` (`--idle`): paused, or nobody at it.
- `busy` (`--hot`): work in flight on this row, such as a panel a helper is still building.
- `captain` (`--captain`): the person's own hold on this row, such as a task's browser while they drive it.

Always pass `label`; it is the dot's only text.
Pass `nativeTitle={false}` only where those same words are already shown; the accessible name stays.
Pass `focusable` on a row whose state the dot alone says (an account, a forge sign-in): the dot is a Tab stop of its own and its words show in the label the app draws for an icon button, on the pointer's rest and the keyboard's focus alike, in place of the native title (`readme.md`, "Facts shown on rest").
Never pass it inside a control, which names the dot already.
Use it where a Badge per row would repeat the same word down the page; keep Badge for one-off states with room.
A panel's status mark is a StatusDot inside its own press target, which carries its words on rest and opens its details (`../panel/Panel`, "The status mark"); the dot there takes `nativeTitle={false}`.
