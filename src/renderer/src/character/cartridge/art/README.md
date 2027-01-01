# The table's pictures

Every picture here is HeyGM's own work: modeled, lit and rendered in Blender by our own scripts, kept with the project's design files, with no downloaded model, texture or photo.

- `slots`, `tray`: the parts the table is laid from, each with its own shadow: a box of three slots and the tray for resting cartridges. `-rest` is with the lamps low, `-work` with them up.
- `console-gm`, `console-far`: the GM's console and another computer's.
- `shells`: the five cartridge shells side by side: one in the color of each family of work, in the order of `WORK_FAMILIES`, and a plain one.
- `case`: the case for finished work, six pictures side by side from shut to open.

A part is rendered by the camera in `../camera.ts`, lying in the middle of the table, and `../paint.ts` leans and sizes it for the place it lies in, so the table can be any size.
The board under the parts, its copper, the connectors, the cables, the faces and the label films are not pictures: the app draws them.
