# The person's language

An approved plan, piece 4; the person's answer: "Your language for anything written to you; the project's own language for commits and pull requests".
`CARD_AUTHORING`, which every persona reads once, gains one sentence: cards, replies and reports are written in the person's context-named language, unless the person asks otherwise, and quoted words keep their own language.
A helper alone reads a second sentence: commits, pull requests, change stories, code and its comments, and the project's documents keep the project's own language, the one its existing commits and documents use.
The GM's per-turn context block gains `person_language`, the language the app speaks on the computer where GM lives, named in English with its tag, such as `English (en)` or `Simplified Chinese (zh-Hans)` (`src/core/prompts/personLanguage.ts`).
A helper's prompt names the same language when its session opens, with a merge card's four headings in it once the catalog translates them, and the card check accepts those headings beside the English ones.
The core is the rule's one home; the context block and the helper's prompt carry only the fact.
