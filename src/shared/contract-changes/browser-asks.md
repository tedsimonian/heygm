A task browser's page asks the person before it uses a passkey, a camera, a microphone, notifications or the clipboard's words.
It adds the core request `gm:browser:ask`, the person's Allow once, Not now or Show Chrome window, and the browser order `gm:task-browser:ask` that carries it to a computer that runs work.
A browser fact gains the optional `ask`, the page's one ask waiting on the person, and `told`, a passkey request the browser told the site no to while the person held it.
The browser orders `gm:task-browser:take` and `gm:task-browser:input` gain the optional `here`, whether the person's window is on that computer.
A view without the change shows no ask, so a permission the page asks for waits until the person returns control, which answers it no.
A computer without the change refuses every ask as before and never sends `ask` or `told`, so the home sends it no `gm:task-browser:ask`.
