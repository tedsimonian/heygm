# The table's pictures

Every picture here is HeyGM's own work: modeled, lit and rendered in Blender by our own scripts, kept with the project's design files, with no downloaded model, texture or photo.

- `table-rest`, `table-work`: the table with its lamps low and up.
- `mat-far`, `mat-near`: the mat another computer's console stands on, by which side of the table's edge it lies.
- `console-gm`, `console-far`: the GM's console and another computer's.
- `shells`: the four cartridge shells side by side, weakest model first.

`places.json` holds where each picture lies in the 1440 by 860 scene it was cut from, and `../camera.ts` repeats that scene's camera, so what the app draws lands on what Blender rendered.
The faces and the label films are not pictures: `../pixels.ts` draws them dot by dot.
