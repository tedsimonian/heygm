A controlling window reads and changes Start at login on the GM's computer with `gm:home-login:get` and `gm:home-login:set`, without reading or changing its Dock.
`gm:settings:panels:set` and `gm:plugins:off-panels` now reach views for recovery from safe mode.
`gm:runbooks:files` and `gm:runbooks:read` list and read the files of a built-in runbook or the personal folder without opening a path on either desktop.
A view sets `homeSettings` only when its GM lists this change, so neither an older view nor a view of an older GM sends the requests.
