# OpenRouter pictures

The person asked for pictures through OpenRouter, for someone whose ChatGPT plan makes none, and chose a switch beside Codex and Grok that stays off until they turn it on.
A helper's `generate_image` now also makes a picture through the person's OpenRouter account, paid from its balance, after every plan that may draw (`docs/image-generation.md`).
The tool is served while the helper's computer has an account that may make pictures and whose switch is on, so a person who never turns the OpenRouter switch on is served the tool as before.
The GM's own tools and prompt are unchanged.

## Served sentence ledger

1. tool generate_image: "Make one picture through the person's Codex plan (OpenAI) or Grok subscription (xAI) and save it as a new PNG or JPEG; Grok makes only opaque JPEGs." Kept: it also names the OpenRouter balance (OpenAI's model, or Google's as its backup).
2. helper instructions, helpers served the tool: "You can make pictures with your `generate_image` tool, through the person's Codex plan or Grok subscription and counted on its allowance: ..." Kept: it now reads "through the person's Codex plan, Grok subscription or OpenRouter balance, which it spends".
3. `heygm-assets-axi price`: its list of services gains `openrouter`, whose price it gives for a batch. Kept.

- Added (tool answers): `with OpenRouter` names the service that made a picture, and `generate_image made nothing: <reason>.` gains fixed reasons for the OpenRouter switch, budget, balance, key and refusals, and for the person's limit for paid jobs; a picture made with it says what it cost, for the report.
  A picture saved under another ending than the path asked says so and names the new path.

This adds about 8 tokens to a served helper's tool list and about 4 to its instructions, and changes no GM fixed context.
