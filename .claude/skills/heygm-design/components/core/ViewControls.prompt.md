# ViewControls

The bar of any view the person can zoom and drag: the studio's board, an editor's map or tree.
Two icon buttons, Zoom out and Zoom in, then "Reset view" in words.
It stands inside the view, at its bottom end corner, and shows only once the view has left its rest.

Every such view moves the same way:

- The mouse wheel zooms at the pointer; a pinch does the same.
- Dragging the empty ground moves the view; a drag that starts on a thing that can itself be moved moves that thing.
- A double click on the empty ground zooms in one step at the pointer.
- With the keyboard in the view, `+` and `-` zoom, the arrows move and `0` resets.
- At rest the whole view fits.
  It never goes further out than that, and never leaves the frame.
- The view keeps its place while the person is elsewhere in the app, and Reset view brings it back over `--dur-med`, at once with reduced motion.
