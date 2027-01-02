# The GM finds a model by its everyday name

A task the person asked to run on "Neon" waited, because the router matches a named model only by its exact id or key, a named model never falls back, and the GM's model list named only placed models, so it had no key for a model in no level.
The approved plan for short model names (part 1) chose to let the GM map the name itself, with no name matching in the host.
The person asked that the GM not always be served the whole model list, only how many off models it can still run and a way to see them when needed.

What the GM is now told:

- **Context, `models_by_intelligence_bucket`:** after the placed rows, one line counts the offered models in no level per provider, listed and by-name alike, which run only when named, and names the read that lists them. When nothing placed is available, the line says which fallback automatic routing uses instead. No off model gets a row.
- **A read, `models.offered`:** listed through `app_state` `area: "reads"`, it answers every offered model in no level with key, name, provider and computer, narrowed by an optional text.
- **`spawn_helper.shape.override_model_id` (its one home; `update_task` points to it):** pass a key from the list or the read; map the person's everyday name to that key, reading the off models first when no placed model fits; ask on a card when two names fit equally.
- **The `named-model-wait` wake:** when the waiting name is no model's key but an everyday name that fits one placed model in the model list better than any other, or, when no placed model fits, one off model in the read better than any other, set that key with `update_task override_model_id` and `start_now` without asking; otherwise, as when the name is itself a model's key, two models fit it equally or none does, ask as before.

The fixed context grows by about 52 tokens, all in the `override_model_id` description (24,413 to 24,465 by `tests/helpers/promptBudget.ts`'s count). The count line is served once per conversation and again only when it changes; the read costs nothing until called.

Served sentences removed or altered (`node scripts/served-sentences.ts`):

1. tool spawn_helper · shape
   - Before: override_model_id: The user-named model: exact id or provider-qualified key if the provider matters.
   - After: override_model_id: The user-named model, as a key from models_by_intelligence_bucket or app_state read models.offered, provider-qualified if the provider matters.
   - Mark: kept. It still asks for an exact key, provider-qualified when the provider matters, and now says where the key comes from.

The `named-model-wait` wake, which the script does not read, keeps its sentence asking the person on a card, now opened by "Otherwise, as when the name is itself a model's key, two models fit it equally or none does" after the new sentence.
