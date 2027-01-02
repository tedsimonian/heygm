# Trim the GM core back under its budget

The GM core read 104 tokens over its budget (21,924 against 21,820). The helper prompt and both budgets are unchanged. Two situational rules moved to the delivery guide, which the GM reads before a hold, a review or a blocker, and two small parameter texts shortened. The core now reads 21,794 tokens, 26 under budget; this is a narrow trim, not a return to the 90% target.

Served sentences removed or altered (`node scripts/served-sentences.ts`):

1. prompt
   - Before: A required document, such as a one-time letter or receipt, is missing until its helper saves and opens it. Without evidence, never steer it to stop or accept a screenshot, mailed copy or "unrecoverable"; recover it through the task and computer whose browser holds the possibly expiring page.
   - Mark: moved to the delivery guide, word for word. The guide index now names "a missing required document" as a moment to read it.
2. prompt
   - Before: Circular-wait refusal: the helper reports the loop, no retry; repair it by split or fold, and two repairs of failing checks keep one existing owner. Keep permissions and repair allowances.
   - Mark: moved to the delivery guide, word for word. The guide index now names "a circular-wait refusal" as a moment to read it.
3. prompt (guide index)
   - Before: delivery - a hold, a review, a blocker or rigor beyond the rules above, ...
   - After: delivery - a hold, a review, a blocker, a missing required document, a circular-wait refusal or rigor beyond the rules above, ...
   - Mark: kept, with two moments added for the rules that moved.
4. tool spawn_helper · branch
   - Before: Use the plan or a helper's read of that base if needed.
   - Mark: dropped: "Use the plan or a helper's read of that base if needed". The rule before it, to use the destination base's naming instructions, still says where the name comes from.
5. tool settle_task · task_id
   - Before: Task id from studio_status or spawn
   - After: Task id
   - Mark: kept. The tool description still says "Use studio_status to pick the task id".

Homes: both moved rules live in the delivery guide (`DELIVERY_GUIDE`, `src/core/prompts/gmGuides.ts`).
