# The work a reply started is named under its card

A plan, its second change (the person's pick "Yes, as a second change that starts once this one merges"), from an earlier task: three replies on helper cards went to the GM, and nothing in their threads said what became of them.
`spawn_helper` takes a top-level `from_card`: the card whose thread holds the person's reply the new work answers, the GM's own or one a helper's report names.
The app then writes a line in that card's thread naming the task, under an ended card too; its answer says whether it wrote the line, and a card the person never replied under gets none.
The rule's one home is that parameter's description.
`CARD_REPLY`'s hand-off, which the GM reads too, now asks a helper to name the card's id in `needs_gm`, so the GM has the id to pass.
The fixed context grows by about thirty tokens, the new parameter and the card id in the hand-off.
