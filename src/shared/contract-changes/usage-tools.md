# Usage's tools and skills

A new request, `inf:usage:tools`, answers each tool and skill used in a Usage period, over all work, one project or one task, with its calls, its failed calls and its estimated tokens and dollars (`usageToolsSchema`).
The read catalog serves it as `usage.tools`.
A crewmate's `tool_end` event gains an optional `spend`: the tool, the skill it opened and the call's estimated tokens, never its arguments or its answer.
An older home has no such request, so Usage there says tools and skills could not be read.
An older computer that runs work sends no `spend`, so its calls are not counted.
