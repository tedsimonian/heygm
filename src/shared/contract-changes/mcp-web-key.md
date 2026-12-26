# A key for an MCP server at an address, and paid actions

`inf:integrations:add`'s second argument takes an optional `key`: the key of the person's own account at a server that takes one with each request in place of a sign-in, which the home keeps in Secrets.
A view's `ThisMac` says `mcpWebKeys` when its home lists this change.
An older home refuses a request with `key` as malformed, so a window whose home does not list this change offers no key field and sends none.
Adds the optional field `paid` to an action in the integrations view, set when a call may cost the person money.
An older view ignores the field, and its press on such an action's rule is refused with words saying why.
