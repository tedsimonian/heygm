# The browser's compare command

`heygm-browser-axi compare <file.html>` shows a page before and after a change in one step:
both pictures,
one joined picture to look at,
how much changed and where,
and the `views` line for the card (`docs/task-browser.md`,
"Before and after").

| Flag | What it does |
| --- | --- |
| `--from <commit>` | The commit the change started from; without it, uncommitted files are compared with the last commit. |
| `--name <name>` | The pictures' names: `<name>-before.png`, `<name>-after.png` and `<name>-both.png`. |
| `--press <keys>` | What to press in each version first, such as `Enter ArrowUp:2 click:0.5,0.5`. |
| `--after <seconds>` | How long to wait before the picture; 2 without it. |
| `--size <WxH>` | The page's size; 1280x720 without it. |

Its answer prints as plain lines and not as TOON, so the helper copies the `views` line as it is.
