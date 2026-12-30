// Gives every link a name that stays the same in all languages. Its types are in names.d.mts:
// the app's tests read this file without the website's packages, so it stays plain JavaScript.

/** The page without its language: `/fr/start/install/` and `/start/install/` are both `/start/install/`. */
export function pageOf(path, { base, locales }) {
	const inside = path.startsWith(`${base}/`) ? path.slice(base.length) : path;
	const [, first = ''] = inside.split('/');
	return locales.includes(first) ? inside.slice(first.length + 1) || '/' : inside;
}

export function linkName(url, from, site) {
	const download = Object.entries(site.downloads).find(([, address]) => address && address === url.href);
	if (download) return `Download for ${download[0]}`;
	if (url.href === site.coffeeUrl) return 'Support';
	if (url.href === site.repoUrl) return 'View the code';
	if (url.origin !== site.site) return `Outside: ${url.host}`;
	const page = pageOf(url.pathname, site);
	const step = from.step && /^#(\d)/.exec(url.hash);
	if (step) return `Roadmap step ${step[1]}`;
	if (from.page === '/' && page === '/start/what-it-is/') return 'View the docs';
	return `Page: ${page}`;
}
