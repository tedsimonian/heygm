Adds `helper` to a card's optional `answeredBy` (`Card`), beside `gm`.
The app sets it on its own card for a helper's ask - a secret to keep or use, secrets to move in, an integration call - so a reply under the card reaches the helper that asked.
It rides `gm:cards:list` and the `gm:cards` push.
A desktop view whose hello does not list the change reads `answeredBy` as a closed set, so a home leaves a `helper` answerer out of the cards it sends there, and such a view draws the card with no reply row; before, it drew one answered by the GM on a secret ask, use or move-in card.
A view that lists the change keeps a card with a secret's masked field free of a plain field beside it, so a home also leaves any answerer off such a card for a view that does not list it, the phone included.
