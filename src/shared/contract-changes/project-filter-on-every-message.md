# The project filter on every message

`gm:converse` takes a new optional field, `allProjects`, true while the window shows the project pill with All projects picked.
`gm:cards:reply`'s object takes two new optional fields, `focusedProjectId` and `allProjects`, the window's project filter as `gm:converse` carries it.
An older home drops the new fields, so its GM hears All projects as no filter and a reply under its card without one, as before.
