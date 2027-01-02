# Say two GM tool rules once

The GM core read over its budget. Two tool texts restated what a neighboring text already says. The helper prompt and both budgets are unchanged.

Served sentences removed or altered (`node scripts/served-sentences.ts`):

1. tool app_change · computer
   - Before: For a window's own setting (window true in app_state): the Mac, by name or id, that controls this one and whose window the person means, usually the one person_at names.
   - After: As app_state's computer, for the window the person means, usually the one person_at names.
   - Mark: kept. `app_state`'s `computer` says the window's own setting, window true, name or id, and the computer that controls this one.
2. tool app_change · computer
   - Before: Omit it for this computer.
   - Mark: moved to `app_state` · `computer`, which says it word for word and which this parameter now points to.
3. tool install_plugin
   - Before: Remove an added runbook with action remove and its id as spec.
   - Mark: moved to `install_plugin` · `spec`.
4. tool install_plugin · spec
   - Before: The package, git address or full folder path to add; the added runbook id to remove
   - After: The package, git address or full folder path to add; with action remove, the added runbook id
   - Mark: kept, now naming the action.

Homes: a window's computer is `app_state`'s `computer`; removing an added runbook is `install_plugin`'s `spec`.
