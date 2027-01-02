A controlling window and a GM that both list this change open the move, copy and keep-one cards in that window and show the corresponding controls in Devices.
The handovers keep `fromHome` so an older window does not consume the card, and a window controlling an older home leaves it up too.
A window that started a move can answer `gm:devices:confirm-move` over `gm:view:ask`, signing only for its pending destination with an enrolled approval key after local confirmation.
The GM never asks an older window for that signature or uses the old computer's prompt for a remote move.
