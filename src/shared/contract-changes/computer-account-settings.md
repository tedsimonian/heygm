Adds the orders `gm:sign-ins:rename`, `gm:sign-ins:set-enabled` and `gm:sign-ins:pin`, which rename, pause or resume, and prefer one of a computer that runs work's own accounts, saved only on that computer.
Adds the order `gm:sign-ins:read-allowance`, which has that computer read its accounts' allowance now.
Adds an optional last element to `gm:accounts:rename`, `gm:accounts:set-enabled`, `gm:accounts:pin`, `gm:accounts:remove` and `gm:forges:sign-out`, the computer that runs work whose account or sign-in it is.
Adds an optional `accountSettings` field to each computer of `gm:devices:sign-ins`, saying it takes the new orders.
A computer without the change is never sent the new orders: the home shows its items dim, saying to update HeyGM there, and a refresh only asks it for its sign-ins again.
A home without the change never says `accountSettings`, so a view sends it no computer.
