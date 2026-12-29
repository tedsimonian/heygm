// The one place that holds the product name and the web address.
// Change `name` here and every page, tab title and footer follows.
export const name = 'HeyGM';

export const tagline = 'A software factory for making games, from the first idea to launch day.';

// GitHub tells the build where the site lives (see .github/workflows/docs.yml), so
// a new domain or a renamed repository needs no edit here, only a new run.
// The values after ?? are for building on your own computer.
export const repoUrl = `https://github.com/${process.env.GITHUB_REPOSITORY ?? 'tedsimonian/heygm'}`;
// Where people can support the maker. Leave it empty and the link goes away.
export const coffeeUrl = 'https://buymeacoffee.com/tedsimonian';
export const site = `https://${process.env.PAGES_HOST ?? 'heygm.dev'}`;
export const base = process.env.PAGES_BASE_PATH ?? '';

// Put the address of a finished download here and its button appears on the home page.
// Leave it empty while there is nothing to download, so no button leads nowhere.
export const downloads = { windows: '', linux: '' };

// The languages of this site. English lives at the root. README.md says how to add one.
export const languages = {
	root: { label: 'English', lang: 'en' },
};
