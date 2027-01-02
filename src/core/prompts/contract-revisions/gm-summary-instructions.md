# The GM on Claude folds with its own summary instructions

From an earlier task: the person asked for the GM's own summary instructions, keeping each fold summary near 6,000 tokens, tuned against an evaluation set.
Each fold of the GM's Claude conversation now ends the client's summary prompt with `GM_SUMMARY_INSTRUCTIONS` (`src/core/prompts/gmSummary.ts`), which the seat hands the client through a `PreCompact` hook.
They replace the client's nine coding sections with five: the person's live asks quoted whole, promises and waiting steps, work in flight, the person's rulings and the next step, in up to 6,000 tokens, with no file contents, code, paths or task state the context resends.
Their home is the fold's own instructions; the core, the tools and the wakes do not change, so the fixed context does not grow.
Helpers and the Pi GM keep their own summary prompts.
