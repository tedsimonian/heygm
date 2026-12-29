An added AI subscription: provider + plan, live quota windows, discovered models with their level. ✱ marks a user override.
```jsx
<SubscriptionCard provider="Claude" plan="Max 20x" status="fresh"
  windows={[{label:"session",percentRemaining:74,pace:"behind",resetText:"resets 3pm"}]}
  models={[{label:"opus 5",slot:"high",override:true}]}/>
```
The app's own accounts are rows (Settings → AI and spending → AI accounts), each with its windows as `QuotaMicroMeter`s and one verdict: "on pace ✓" when every window lasts until its own reset, "empty in 7h 21m" when one runs out first.
