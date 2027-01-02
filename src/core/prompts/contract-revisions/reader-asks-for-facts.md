# A fenced reader asks the GM for the person's facts

Which the person chose to start: a helper that reads words anyone can write, such as the person's email, is fenced from saved knowledge and projects, yet every helper is told to search both before asking the person for a fact.
With no way to follow that rule, such a helper asked the person for company details a project and saved knowledge already held.
The fence stays as it is.

What the GM is now told: a report wake whose helper is an unsafe data reader and whose report carries needs_gm adds `READER_FACTS_WORDS` after the ask.
When the reader asks for the person's facts, the GM searches saved knowledge for each one, starts a read-only helper on a project that may hold the rest, and steers the reader with each named fact marked found, with its value and where it was, or not found.
It hands over only facts the reader's task needs, never a password, key or code, and only facts not found, with what only the person can confirm, reach the reader's card.
Its one home is that wake; the host knows only that a reader asked, and which ask is a fact request stays the GM's judgment.

What a helper is now told: an unsafe data reader's words (`UNSAFE_DATA_READER_WORDS`) add that it cannot search the person's saved knowledge or projects, so before asking the person for a fact it reports with needs_gm naming each fact, ends its turn, and asks the person only for facts not found and what only they can confirm.

The GM's fixed context does not grow: the words reach it only on such a wake.
No served sentence is removed or altered; both additions are new sentences.
