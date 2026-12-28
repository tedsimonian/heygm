A number to type, with − and + at its ends: 40 high, 2px `--control-line`, 10 corners, the number in the middle.
`less` and `more` name the two buttons for a screen reader, each with what it changes, as "More: Damage".
A half-typed number stays in the box and changes nothing until it is one, and `min` and `max` hold for the buttons and for typing.
`NumberInput` is the same box without the buttons, for a table's cell or beside a slider.
```jsx
<NumberStepper value={damage} min={0} step={1} less="Less: Damage" more="More: Damage" onChange={setDamage}/>
```
