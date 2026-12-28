// The newest downloads, read from the project's GitHub releases each time the site is built.
// The release job starts a new build of the site, so nobody edits an address by hand.
import { repoUrl } from '../site.config.mjs';

/** Each computer system and how the name of its installer ends. */
const endings = { windows: '.exe', mac: '.dmg', linux: '.AppImage' };

export type System = keyof typeof endings;

interface Release {
	draft: boolean;
	tag_name: string;
	html_url: string;
	published_at: string;
	assets: { name: string; browser_download_url: string }[];
}

async function readReleases(): Promise<Release[]> {
	const api = process.env.GITHUB_API_URL ?? 'https://api.github.com';
	const token = process.env.GITHUB_TOKEN;
	try {
		const answer = await fetch(`${api}/repos/${new URL(repoUrl).pathname.slice(1)}/releases?per_page=100`, {
			headers: token ? { Authorization: `Bearer ${token}` } : {},
		});
		if (!answer.ok) throw new Error(`GitHub answered ${answer.status}`);
		return await answer.json();
	} catch (error) {
		// On GitHub the build stops, so the site that is online keeps its working buttons.
		if (process.env.CI) throw error;
		console.warn('Could not read the releases, so this build has no download buttons.', error);
		return [];
	}
}

// Real versions have a name such as v0.2.0. Test builds have other names and must never reach visitors.
// Beta releases count too. GitHub's own "latest" address leaves them out.
const releases = (await readReleases())
	.filter((release) => !release.draft && /^v\d/.test(release.tag_name))
	.sort((a, b) => b.published_at.localeCompare(a.published_at));

/** The newest installer of each system. A release with only notes, and a system without an installer, are left out. */
export const downloads = (Object.keys(endings) as System[]).flatMap((system) => {
	for (const release of releases) {
		// The plain installer runs on most computers, so one for ARM chips only never takes its place.
		const file = release.assets.find(({ name }) => name.endsWith(endings[system]) && !/arm64/i.test(name));
		if (file) {
			return [{ system, href: file.browser_download_url, version: release.tag_name.replace(/^v/, ''), notes: release.html_url }];
		}
	}
	return [];
});
