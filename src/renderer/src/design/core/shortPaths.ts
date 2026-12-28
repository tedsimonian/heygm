/** A place on a disk with a folder in it: "/home/me/game/coin.png", "C:\games\frog\coin.png". */
const PLACE = /(?<![\w:/\\.~-])(?:[A-Za-z]:|~)?(?:[\\/][^\\/\s"'`:*?<>|]+){2,}/g;

/**
 * A line about what a helper does right now, with each long place cut to the
 * file it names: the folders are the machinery's, and the record's Activity
 * keeps them.
 */
export const shortPaths = (text: string): string =>
  text.replace(PLACE, (place) => place.slice(place.search(/[^\\/]+$/)));
