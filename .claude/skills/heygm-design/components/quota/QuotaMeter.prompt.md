One quota window as a 3px bar: "62% left · on pace · resets Fri".
```jsx
<QuotaMeter label="weekly" percentRemaining={62} pace="on_pace" resetText="resets Fri" clockPercent={38}/>
```
Pace vocabulary: "ahead" = usage ahead of the reset clock (burning faster than linear - conserve, warn/amber); "behind" = usage behind the clock (calm, green); on_pace=accent; ≤10% forces danger.
`clockPercent` draws the linear-pace marker (┃) at the window's timeRemainingPercent - fill ending left of it means burning faster than the reset clock; omit it when pace is unknown.
The bar is on a `--bg-3` track, its label in micro capitals at the left and its words in mono `--text-sm` at the right, cut from their end when room runs out.
An account with no readable window says so in one line, never a silent blank and never an invented meter.
