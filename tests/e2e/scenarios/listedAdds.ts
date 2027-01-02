import type { Scenario } from "../mockProvider";

/** "add the shared one <id>" and "look for shared <words>", each one call of the GM's. */
export const ADD_LISTED_MARKER = "add the shared one ";
export const FIND_LISTED_MARKER = "look for shared ";

/** A listed add is one install_plugin call naming the listing, and a search one app_state read. */
export const listedAdds: Scenario =
  () =>
  ({ isGm, wantsStream, latestUserTail, hasToolResults }) => {
    if (!isGm || !wantsStream || hasToolResults) return undefined;
    const said = (marker: string) =>
      latestUserTail
        .split(marker)[1]
        ?.split(/["\\\n]/)[0]
        ?.trim();
    const id = said(ADD_LISTED_MARKER);
    if (id)
      return {
        calls: [
          {
            name: "install_plugin",
            args: { from: "listed", spec: id, evidence: ADD_LISTED_MARKER + id },
          },
        ],
      };
    const text = said(FIND_LISTED_MARKER);
    if (text)
      return {
        calls: [{ name: "app_state", args: { read: "community.listings", args: { text } } }],
      };
    return undefined;
  };
