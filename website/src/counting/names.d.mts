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

export function pageOf(path: string, site: Pick<Site, 'base' | 'locales'>): string;
export function linkName(url: URL, from: { page: string; step: boolean }, site: Site): string;
