# A Pi GM is served commands in release builds

The person answered the reading of the GM on commands with "Switch Claude now; Pi after its title fix passes a rerun" (`switch-now`), and the rerun passed: 235 of 300 runs on commands against 224 on typed tools, with the low end of the difference at 0.0 points against a limit of -5.

What a GM on Pi in a release build is now told: what one in an alpha build is told while its runtime's switch is on (`gm-commands.md`, `gm-call-templates.md` and the revisions after them): `app_command` and `read_more` in place of the typed tools, and the prompt's list of commands with each tool's own description whole.
No sentence is added, removed or reworded; both modes keep their words.
A release build now serves every GM commands; only the setting `HEYGM_APP_TOOL_COMMANDS=none` serves one its typed tools.

A Pi conversation resumes at the upgrade with its earlier calls as they were made, since Pi serves its prompt and tools afresh on every request.
Homes: the switch's GM row (`APP_TOOL_COMMANDS_SWITCH`); every rule keeps its home.
