import source from "../../packaging/release-source.json" with { type: "json" };

/**
 * Whether the server this build reads its updates from counts the copies in
 * use (docs/sharing.md, "The update check's active mark"). GitHub counts none.
 */
export const COUNTS_COPIES = (source as { countsCopies?: boolean }).countsCopies === true;
