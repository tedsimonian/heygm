A controlling window reads a GM’s Mac permission question with `gm:devices:mac-prompt` and stops only the waiting command with `gm:devices:stop-command`, by task and live token.
`gm:devices:screen-sharing` opens Screen Sharing only in a paired window on another Mac, using its GM’s address.
A GM asks only a window listing this change for `gm:devices:browser-files`, over `gm:view:ask`: the window chooses files, returns one piece at a time and releases the pick.
No path crosses the connection.
`gm:auth:missing-clients` and `gm:auth:install-client` check or install Claude Code or the Codex CLI on the GM’s computer or another computer that runs work.
Only a work computer listing this change receives the corresponding `gm:sign-ins:missing-clients` and `gm:sign-ins:install-client` orders.
Older windows keep their existing controls; a newer window on an older home offers neither permission nor install controls.
