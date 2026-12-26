// The one place that holds the product name and the web address.
// Change `name` here and every page, tab title and footer follows.
export const name = 'HeyGM';

export const tagline = 'From first idea to a released game, one step at a time.';

// GitHub tells the build where the site lives (see .github/workflows/docs.yml), so
// a new domain or a renamed repository needs no edit here, only a new run.
// The values after ?? are for building on your own computer.
export const repoUrl = `https://github.com/${process.env.GITHUB_REPOSITORY ?? 'tedsimonian/heygm'}`;
export const site = `https://${process.env.PAGES_HOST ?? 'heygm.dev'}`;
export const base = process.env.PAGES_BASE_PATH ?? '';
