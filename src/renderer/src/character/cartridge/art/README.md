# The table's pictures

Every picture here is HeyGM's own work: modeled, lit and rendered in Blender by our own scripts, kept with the project's design files, with no downloaded model, texture or photo.

- `slots`, `tray`, `socket`: the parts the table is laid from, each with its own shadow: a box of three slots, a tray for resting cartridges and a cable socket. `-rest` is with the lamps low, `-work` with them up.
- `console-gm`, `console-far`: the GM's console and another computer's.
- `shells`: the four cartridge shells side by side, weakest model first.

A part is rendered by the camera in `../camera.ts`, lying in the middle of the table, and `../paint.ts` leans and sizes it for the place it lies in, so the table can be any size.
The board under the parts, its copper, the faces and the label films are not pictures: the app draws them.
