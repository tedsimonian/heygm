A panel on the personal snapshot (`gm:plugins:personal`) gains the optional `failing`: each read of the person's own panel that keeps failing, with what it reads, since when, how many tries in a row, the newest answer and whether the person asked the GM (docs/personal-panels.md, "Reads that keep failing").
A new request, `gm:plugins:ask-gm`, is the person's Ask the GM on such a panel, answering false when nothing was told.
A view without this change ignores `failing` and never sends the request; a home without it sends no `failing` and the view shows no failing reads.
