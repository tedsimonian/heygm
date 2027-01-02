# Panel settings change

Adds the request `gm:plugins:settings:change`: a panel's change of one setting its manifest's `actions` grant names, asked by this computer's own window on the person's press in the panel and run as the person.
Adds the optional `panel` field to the `personalized`, `repo_configured` and `repo_runs_on` pushes: the title of the panel the person changed the setting in.
An older side never asks the request, and an older reader drops the `panel` field and shows the line without the panel's name.
