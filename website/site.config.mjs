// The one place that holds the product name and the web address.
// Change `name` here and every page, tab title and footer follows.
export const name = 'HeyGM';

export const tagline = 'From first idea to a released game, one step at a time.';

// On GitHub the build reads the owner and repository by itself, so a renamed
// repository gets the right web address on its next build. The second value is
// only used when you build on your own computer.
const repository = process.env.GITHUB_REPOSITORY ?? 'tedsimonian/heygm';
const [owner, repo] = repository.split('/');

export const repoUrl = `https://github.com/${repository}`;
export const site = `https://${owner.toLowerCase()}.github.io`;
export const base = `/${repo}`;
