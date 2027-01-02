// Counts visits, clicks and where people stop, with PostHog. README.md, "Visitor numbers", explains it.
// Without a project token this adds nothing at all, so only the live site counts (see .github/workflows/docs.yml).
import { base, coffeeUrl, downloads, languages, repoUrl, site } from '../../site.config.mjs';

const HOSTS = { us: 'https://us.i.posthog.com', eu: 'https://eu.i.posthog.com' };

/** What the page needs to know, or nothing when there is no token. */
export function settings({ POSTHOG_TOKEN = '', POSTHOG_REGION = '' }) {
	const token = POSTHOG_TOKEN.trim();
	if (!token) return undefined;
	// Everything here ends up in the page for all to read, so a private key must never get this far.
	if (!token.startsWith('phc_')) throw new Error('POSTHOG_TOKEN must be the project token, which starts with phc_. Never put a personal API key here.');
	const host = HOSTS[POSTHOG_REGION.trim().toLowerCase()];
	if (!host) throw new Error('POSTHOG_REGION must be us or eu.');
	return { token, host, site, base, repoUrl, coffeeUrl, downloads, locales: Object.keys(languages).filter((l) => l !== 'root') };
}

/** @returns {import('astro').AstroIntegration} */
export default function counting() {
	return {
		name: 'counting',
		hooks: {
			'astro:config:setup': ({ command, injectScript }) => {
				const now = command === 'build' && settings(process.env);
				if (now) injectScript('page', `import { count } from '/src/counting/count.ts'; count(${JSON.stringify(now)});`);
			},
		},
	};
}
