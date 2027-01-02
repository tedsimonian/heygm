# A report's asks are delivered to 4,000 characters and kept whole

An earlier task's audit found a helper's `needs_gm` cut at 300 characters with no mark: the GM lost its third request and could not tell anything was missing.
The person chose to start finding 2 on that audit's card, asking for a bound near 4,000 characters and for the whole words to be kept on the task record where both sides can find them.

What changed:

- A report's `needs_gm`, `waiting_on_person` reason and `check_back` `waiting_for` are delivered up to 4,000 characters, where they were cut at 300. A longer one arrives as its first 4,000 characters and a mark naming how many it shows, its whole length and the read that returns the rest: `tasks` key and field `reports`. The report wake and the GM's context carry that delivered copy.
- The report's event keeps the whole words, and the by-key `tasks` read lists each report with `needs_gm`, `waiting_on_person` and `check_back` as well as its text.
- The helper's receipt names each field it cut, with its length, and the same read.

Homes: the mark itself (`deliveredAsk`, `src/core/tasks/reportEntry.ts`), the report receipt, the descriptions of the three report fields, and the `tasks` description's key reads.
The GM's fixed context grows by about 4 tokens (characters / 4), in the `tasks` description.

Served sentences removed or altered (`node scripts/served-sentences.ts`):

1. tool report · waiting_on_person · reason (helper)
   - Before: What the person still has to read or decide, in a few plain words
   - After: What the person still has to read or decide, in a few plain words.
   - Mark: kept, with a closing full stop added before the new sentence on the delivered length.
2. tool tasks (helper and GM)
   - Before: Key reads: reports, cards, choices, brief, checks/reviews, sessions, earlier attempt.
   - After: Key reads: reports with their whole asks, cards, choices, brief, checks/reviews, sessions, earlier attempt.
   - Mark: kept, with "with their whole asks" added, since a report's read now carries what it asked, whole.
