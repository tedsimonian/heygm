# A card's open words are short

Ted, who makes HeyGM, found cards "so hard to digest and read" and asked for words "any 5-year-old can understand".
The card now shows its title, its picture and its first lines, and keeps the rest one press away (`docs/advanced-information.md`), so its first words carry the whole message.

What the first mate is now told: a card's title is at most 8 everyday words, the sentences in the open are at most 12 words and say what a person will see or do, never how it is built; a fold's sentence keeps the 25 words it had.
A crewmate's `risk` line now names what a person could lose or notice, never a file or code name, because the risky-change warning shows that line as it is written.

The rule's one home is the card authoring source (`CARD_AUTHORING_PARTS`); the risk line's home is the `risk` parameter.
No check refuses a longer title: a refused card is written again, which costs more than the long title does.

Altered served sentences:

1. Both prompts: "A card sentence holds one fact in at most 25 words." now reads "A fold's sentence holds one fact in at most 25 words." after the new sentence. Mark: kept (for folded text; open text is held to 12).
2. Crewmate, the `risk` parameter: "one plain line of at most 100 characters naming the concrete reason" now reads "one line of at most 100 characters, in everyday words, naming what a person could lose or notice, never a file or code name". Mark: kept.
3. Crewmate, the `title` parameter: "Short sentence-case title" now reads "Sentence-case title of at most 8 everyday words". Mark: kept.

Cost: about 40 tokens in each prompt and 15 in a crewmate's tools.
