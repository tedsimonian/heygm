# Can run and Runs your GM as switches

Part 3 of the plan for a computer's switches (Can control your GM, Can take work, Can run your GM, Runs your GM), from the person's ask that "runs GM" be active on one computer only.
Moving the GM and keeping a copy of its record are now two switches on a computer's row in Settings → Devices, and the ⋯ menu no longer holds them.
The `home-move` line now says turning on that computer's Runs your GM shows what differs after the move, and its card says this computer would still control the GM and keep a copy.
The `standby-keep` line now says only the person's turning on that computer's Can run your GM starts a copy, and its card says to turn it on in that computer's row.
The `keep-home` card says the other stops running the GM and keeps a copy, where it said it steps down.
The `device-ability` line no longer says a computer's last switch cannot be turned off this way: whether it is the last, counting a copy the computer keeps, is asked on the row its card opens, which asks to remove the computer instead.
The `copy-stop` line now says it stops a copy as turning off that computer's Can run your GM does, and that a computer whose Can control and Can take work are both off keeps its copy, so removing it is `device-remove`.
Each line is read through `app_state`, so the fixed context does not grow.
These lines are not in the prompt or a tool's description: `node scripts/served-sentences.ts` lists no served sentence removed or altered.
