# Secrets already in another tool

An approved plan, piece 2, with the person's ruling that the move guidance is not read on every session and loads only when a person wants to move secrets.
The GM's `ask_secret` description now ends with one sentence: never ask for a secret the person keeps in another tool, because a helper moves it with the `bring-secrets` skill.
That sentence's one home is the `ask_secret` description; the procedure itself lives only in the skill, which the built-in runbook Moving secrets in holds with no gm or studio section, so no fixed context carries it.
The description's first sentence says the same rules in fewer words to make room.
The fixed context grows by about 18 tokens (`tests/gm-fixed-context.test.ts`).
