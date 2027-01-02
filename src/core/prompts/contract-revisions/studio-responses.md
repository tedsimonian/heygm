# Default correlated helper responses

An earlier task's accepted default policy makes every GM tool message to a helper expect a response unless explicitly guidance-only.
The rule's home is steer_helper's description and response_mode parameter, with explicit cancellation references beside it; dispatch briefs and host operational wakes keep their existing semantics.
The report tool's responses parameter names each request, stable response identity and final or not-yet-answered status; the inbox owner saves its exact text and wake immediately, without needs_gm or turn-end conditions.
The response-request wake teaches correlation, the requested-response wake identifies the actual contributor, and response-missing reports a consumed clean turn's absence without treating unrelated reports as answers.
Queued, backend-confirmed delivery and clean handling remain different facts, and a handling acknowledgement proves no judgment about correctness.
The GM tool surface grows by roughly 100 tokens for default response tracking and explicit cancellation; the helper response schema and wake instructions are outside the GM's fixed context.
