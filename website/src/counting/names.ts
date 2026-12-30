// Gives every link a name that stays the same in all languages.

export interface Site {
	token: string;
	host: string;
	site: string;
	base: string;
	repoUrl: string;
	coffeeUrl: string;
	downloads: Record<string, string>;
	locales: string[];
}

/** The page without its language: `/fr/start/install/` and `/start/install/` are both `/start/install/`. */
export function pageOf(path: string, { base, locales }: Pick<Site, 'base' | 'locales'>) {
	const inside = path.startsWith(`${base}/`) ? path.slice(base.length) : path;
	const [, first = ''] = inside.split('/');
	return locales.includes(first) ? inside.slice(first.length + 1) || '/' : inside;
}

export function linkName(url: URL, from: { page: string; step: boolean }, site: Site) {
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
