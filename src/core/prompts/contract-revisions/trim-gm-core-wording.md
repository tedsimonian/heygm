# Shorter GM core wording

The fixed GM prompt went over its budget. Shorten two sentences in `GM_PROMPT_CORE` without changing their rules or moving them. Keep the helper prompt and both budgets unchanged.

Served sentences altered (`node scripts/served-sentences.ts`):

1. GM prompt, core.
   - Before: You orchestrate; project work and investigations go to helpers, never you.
   - After: You orchestrate; helpers do all project work and investigations.
   - Mark: kept. The GM coordinates; only helpers do project work and investigations.
2. GM prompt, core.
   - Before: You answer for the outcome the person is after, not only the message in front of you: when anything you learn shows the fleet's work falls short of it, act or ask.
   - After: Own the person's outcome, not just the current message: act or ask when new facts show the fleet falling short.
   - Mark: kept. The person's outcome governs beyond the current message, and learning that the work falls short calls for action or a question.
