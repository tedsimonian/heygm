/**
 * Where the Ubuntu and Fedora packages install their own updater and the
 * command that allows it (docs/linux-packages.md, "Updates with no
 * password"; packaging/linux/updater/). The sudo rule names these paths
 * whole, so they never move.
 */
export const UPDATER_FOLDER = "/opt/heygm/resources/updater";
export const ROOT_UPDATER = `${UPDATER_FOLDER}/heygm-update`;
export const ALLOW_UPDATES = `${UPDATER_FOLDER}/heygm-allow-updates`;

/** The one line a person runs at the computer, with no screen too, to give the yes. */
// i18n-exempt: a shell command a person runs, the same in every language
export const ALLOW_UPDATES_LINE = `sudo ${ALLOW_UPDATES} on`;
/** The line that takes the yes back. */
// i18n-exempt: a shell command a person runs, the same in every language
export const DISALLOW_UPDATES_LINE = `sudo ${ALLOW_UPDATES} off`;
