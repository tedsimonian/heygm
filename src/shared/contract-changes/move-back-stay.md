A card button may carry the new host operation `decline-move-back`, with no argument, for the Stay choice on the GM's move-back offer (`card-gm-move-back`).
The home clears `gm-moved-from`, withdraws `card-gm-move-back`, records a `move-back-declined` seat ledger row and posts one feed line naming Settings → Intelligence.
A view that lists this change draws the Stay button beside Move back and sends it as any card choice.
A view without it is sent `card-gm-move-back` without the Stay button, so Move back remains available and picking a model in Settings → Intelligence still clears the way back.
