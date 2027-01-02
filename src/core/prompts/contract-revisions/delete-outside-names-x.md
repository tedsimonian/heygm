# delete-outside deletes Google content or X content on its own

The approved plan for X keeps X's words 30 days, as Google's are, and deletes one service's words without touching the other's (the person's answer that removal deletes only that service's words).
Settings → Integrations' Data section has a delete row for each kind, and the person expects the GM's delete to separate them the same way.
The GM's `delete-outside` took no value and named only Google content, so it could neither delete one kind alone nor tell the person that X content went too.

What the GM is now told, in `delete-outside`'s line and its value (their one home):

- The delete takes an optional `kind`, `google` or `x`, which deletes only that kind's content; with no kind it deletes both.
- Pass the kind the person named.

Its Activity line names what went: Google content, X content, or both.
No other sentence changes; the line grows by about 35 tokens.

The one altered served sentence, marked:

- Kept, meaning unchanged and widened: "Delete the Google content saved in every conversation on this computer only on the person's typed words: a note takes its place …" now reads "Delete the content from outside saved in every conversation on this computer only on the person's typed words: kind google deletes only Google content, kind x only X content, and no kind deletes both, so pass the kind the person named. A note takes its place …"
