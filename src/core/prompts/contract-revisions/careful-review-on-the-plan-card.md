# A plan card asks which parts get a careful review, the recommended ones ticked

Piece 4 of the smoother-delivery plan; the person chose "Approve and build" with careful review chosen "On the plan card, as a list you can change", and wrote in: "when there are pieces that are recommended to do careful review, their checkbox should be checked by default."
The plan's audit found that six parts of two multi-part plans had Review carefully pressed only after they were built, each adding a second merge card 51 minutes to 4 hours later.

What the studio is now told, in the handoff text (`HANDOFF` in `../cardContract.ts`, studio half):

- A plan card with more than one part asks one optional checkbox question listing every part for a careful review, with a reason beside each recommended part.
- The recommended parts arrive checked and marked `data-gm-recommended`: the one exception to choices arriving unpicked (contract 4.56), which the lint already allows because the question is optional.
- Its fieldset is marked `data-gm-options-only`, since ticking none means none.

What the GM is now told, in the same text (GM half), beside filing every piece in the approval's turn: a part the submitted careful-review answer ticks is filed with `rigor_ask` reviewed, and an unticked part keeps the project's default.

Homes: both rules are the handoff text's, and neither is said elsewhere; Review carefully on merge cards is unchanged.
The host adds no refusal or parser: which parts to recommend stays the planner's judgment, and the rigor each part is filed at is read from the person's submitted answer by the GM.
The fixed context grows by about 30 tokens for the GM.
