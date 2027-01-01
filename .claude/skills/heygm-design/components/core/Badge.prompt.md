Uppercase micro-label for statuses; muted background tints, never loud.
```jsx
<Badge tone="ok" dot>live</Badge>
<Badge tone="accent" mono>on pace</Badge>
```
Tones: neutral / accent / ok / warn / danger / outline. dot adds a status dot; mono for data-derived text.

**The model chip** (`ModelChip`): everywhere a model name sits in a container's top row - a card's head, Observe's session rows and header - it is `<Badge tone="outline" mono>`, never muted text.
It is never truncated and never pushed out of view: it does not shrink, and its flexible neighbor (the task's name, the meta line) takes `min-width: 0` and the ellipsis; a name longer than all the room its row has wraps inside the chip rather than being cut.
It is not clickable, so it has no hover state.
```jsx
<Badge tone="outline" mono>GPT-6 Sol</Badge>
```

**The reduced motion indicator** (`app/ReducedMotionIndicator.tsx`): while the computer's Reduce motion setting is on, Home's top bar shows `<Badge tone="warn" dot>Reduced motion</Badge>` at the start of the group on its right, before Panels, Find and Settings, so a still GM reads as a setting, not a fault.
It is a focusable no-drag button; hover or focus opens a 340 px panel (`--bg-2`, `--line-1` border, `--radius-m`, `--shadow-2`), right-aligned under it, listing what holds still and what appears at once.
The panel's last line names where to change it, the page that computer's own system keeps the setting on; a click keeps the panel open until a click elsewhere or Esc.
It follows the preference live (`character/reducedMotion.ts`), is absent when the setting is off and away from Home, never moves or pulses, and has no hide option or HeyGM override.
