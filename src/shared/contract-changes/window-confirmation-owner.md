# The window owns a system confirmation its GM asks

A GM a command started on a Windows PC asks the window opened beside it the new `confirmation-window` kind of `gm:own-window:ask`, since it has no window for Windows Hello or the Windows password dialog to belong to.
The window lets other programs take the front from it for that prompt, and answers with the new `confirmation-window` answer: the native handle of the window the person is in, or null when it has none to show.
The answer confirms nothing: Windows still answers the GM's own program alone.
A GM asks only a window that lists this change; with a window from before, or none open, its prompt stands on its own as before.
