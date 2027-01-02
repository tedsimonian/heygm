Toggle for settings rows, 44 by 24 with a square knob; checked = accent fill.
A changing state label goes before the switch so the switch stays at the right edge as its words change; other labels follow it.
Pass `labelPosition="before"` for a changing state label.
On a game's own page (Games and tools → Your games), “Ask before merging” is checked when the person is asked first, though stored `autonomy: true` means the opposite; its label reads “Asks first” or “Merges on its own”.
Off, the track is `--surface-input` with a 2px `--control-edge` line and the knob `--fg-2`; on, the knob is `--on-accent`.
A switch that cannot be switched for a reason is marked off (`off`, with its reason as `note`), never disabled: it keeps its state's fill, dimmed as a disabled one is, stays a Tab stop, and a press does nothing; its reason shows on rest and the keyboard's focus and is its description.
A decision model use HeyGM needs to work, such as task classification, shows on and off this way, its note "Always on: HeyGM needs it to work."
```jsx
<Switch checked={v} onChange={setV} label="Track quota pace"/>
```
