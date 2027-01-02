# The GM sets how calls sound when asked

Part of the approved plan on an earlier task, where the person asked that people be able to set how a live voice call sounds, such as how fast it talks and which voice it uses.
`app_change` gains the asked action `live-voice-style`, whose value sets any of `pace` (`slower`, `standard` or `faster`), `wait` (`standard` or `longer`) and `speaker` (`{ source, model, speaker }`, with `null` for that model's standard speaker).
Its current value lists the picked model's speakers and says whether that model takes a speed and a wait, so the GM offers only what the model has.
The rule's one home is that catalog line: a lasting request such as "talk slower on calls from now on" sets Pace, and a call open now changes at its next pause.
No served sentence is removed; the new action name adds a few tokens to the fixed part, measured by `tests/gm-fixed-context.test.ts`.

The ledger entry that comes with it:

app_change gains live-voice-style (asked): a call's pace, wait before answering and the picked model's speaker, the same change Settings' How it sounds makes.
