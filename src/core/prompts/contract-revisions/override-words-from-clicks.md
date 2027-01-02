# Override words from clicks

An earlier task's audit, finding 2, filed on the person's words "a click on a yes button does not count as your yes": the app refused the override after the person clicked a button on a GM card, dropped the go-ahead they typed while a helper's report was being read, and left them copying approval words in by hand.
`update_task`'s `override` parameter now says `from` cites a card's reply or click, `helper-tab`, or `standing`, the words of the override already recorded on the task, so the GM names more holds with the person's one sentence; its one home stays that top-level parameter.
The host takes a card's words from the newer of the person's reply in its thread and their click on one of its buttons, on the GM's cards and a helper's alike, and a click reads as the button's words, the card's title and anything written beside it, the words Merge anyway records too.
A turn's own words are every message of the person's it carries, however it began, so words typed while a helper's report is being read count in that turn.
The GM's soft-hold sentence on a refusal names a click among the words it may cite, and the helper's names a click on its card's button among the words it reports.
The longer `override` description costs about 13 tokens of the GM's fixed context, from 17,672 to 17,685 (`tests/gm-fixed-context.test.ts`).
