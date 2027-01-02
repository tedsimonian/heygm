# A Claude GM is served commands in release builds

The person answered the reading of the GM on commands with "Switch Claude now; Pi after its title fix passes a rerun" (`switch-now`).
A Claude GM passed the GM evaluation, which runs the same cases on typed tools and on commands, at about 39% less input in those cases; on a day of alpha work 3.0% of its command lines ran nothing for their form and were sent again, over the 1% bar, which the person accepted.

What a GM on Claude in a release build is now told: what one in an alpha build is told while its runtime's switch is on (`gm-commands.md`, `gm-call-templates.md` and the revisions after them): `app_command` and `read_more` in place of the typed tools, and the prompt's list of commands with each tool's own description whole.
No sentence is added, removed or reworded; both modes keep their words.
A GM on Pi in a release build is still served the typed tools, unchanged.

The contract stamp moves with the switch, so each Claude GM conversation starts over once at the first release build that serves it commands.
Homes: the switch's GM row (`APP_TOOL_COMMANDS_SWITCH`); every rule keeps its home.
