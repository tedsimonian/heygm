# Times of day are said in the person's local time

The person's words: "we should make an improvement to fm3000's instructions that whenever gm or helper mentions time, by default it should use the user's local time. UTC is very difficult to understand".
A GM note had said an incident started "about 19:11 UTC" while the card's own stamp read 01:48 PM in his time zone, and neither persona was told the person's time zone.
`CARD_AUTHORING`, which every persona reads once, gains one sentence: every time of day written for the person, on a card, in a reply or in a report, is in his local time zone, which the context names, such as 9:05 AM, unless he asks for another; a time a source gives in UTC is converted, and UTC is never written alone.
The GM's per-turn context block gains `person_time_zone`, this Mac's zone with its offset from UTC on the host's clock, such as `America/Los_Angeles (UTC-07:00)` (`src/core/prompts/timeZone.ts`).
A helper's prompt ends with the same fact, "The person's local time zone is America/Los_Angeles (UTC-07:00).", named when its session opens on the Mac where GM lives.
The offset rides beside the name so a model need not know the zone's daylight-saving rules.
The new sentence costs the fixed part about 61 tokens by the app's count; with it the fixed part measures 17,882, under the 18,500 budget, and the context block about 10 tokens a turn.

The ledger entry that comes with it:

The person's words. CARD_AUTHORING: every time of day written for the person is in his local time zone unless he asks for another, converted from UTC, never UTC alone.
The context block names person_time_zone with its current offset, and a helper's prompt names the same zone.
