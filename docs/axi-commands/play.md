# The browser's play command

`heygm-browser-axi play <file.html> --script <file.js>` plays a page of plain files from one script (`docs/task-browser.md`, "A whole play in one script").
Its help says what the script can use.

| Flag | What it does |
| --- | --- |
| `--script <file.js>[,<file.js>]` | The scripts, from the working copy or the task's temp folder; the page opens again between two. |
| `--part` | Plays only what changed, in 12 seconds; always allowed. |
| `--speed <2-10>` | Plays the game's clock that many times faster; sounds and CSS motion keep their pace. |
| `--size <WxH>` | The page's size; 1280x720 without it. |
| `--engine <godot>` | The Godot program, for a game that is not a page. |

`play project.godot --script <file.gd>` plays a Godot 4 game (`docs/task-browser.md`, "A Godot game").
