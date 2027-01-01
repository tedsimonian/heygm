# Counted tool calls

`tool_days` holds how often each tool and skill ran, one row per local day, task, tool and skill, with estimated tokens (`docs/usage.md`, "Tools and skills").
An older build ignores the table and adds nothing to it, so calls made while one runs are not counted.
A record from before the table starts with it empty, and nothing is filled in after the fact.
