One question over the screen, which goes dim behind it: 640 wide, a 2px `--control-edge` border, 16 corners, and the GM's gold contacts along its foot.
Its title is the question, in the title font; its first button does it and says what in words, and **Back** goes back with nothing changed.
The keys stay inside it, Escape and a press outside go back, and focus returns to what opened it.
`data-first` marks where the person begins; without it the first control has the focus.
Use it for one question or one small form that belongs to what is on the screen; a page of its own is for more.
What was typed in a box that sends stays when sending fails, with the reason beside it.
```jsx
<QuestionSheet title="Which one do you want?" onBack={close}>…</QuestionSheet>
```
