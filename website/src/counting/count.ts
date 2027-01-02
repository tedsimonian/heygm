// Listens on the page and says what happened: a link, a demo, a question or a search.
// It only watches. If an ad blocker stops PostHog, nothing on the page changes.
import { linkName, pageOf, type Site } from './names.mjs';
import type { Facts } from './send';

export function count(site: Site) {
	// A copy of the finished site on another address does not count.
	if (location.origin !== site.site) return;

	const page = pageOf(location.pathname, site);
	const stoppedAt = furthest();
	let waiting: [string, Facts][] | undefined = [];
	let send = (event: string, facts: Facts) => void waiting?.push([event, facts]);

	import('./send')
		.then(({ open }) => {
			send = open(site, { page, language: document.documentElement.lang }, () => ({ stopped_at: stoppedAt() }));
			for (const one of waiting ?? []) send(...one);
		})
		.catch(() => (send = () => {}))
		.finally(() => (waiting = undefined));

	/** Pressing the same thing many times on one page counts once. */
	const told = new Set<string>();
	const once = (event: string, facts: Facts) => {
		const key = JSON.stringify([event, facts]);
		if (told.has(key)) return;
		told.add(key);
		send(event, facts);
	};

	const search = searches((words, found) => once('search', { words, found }));

	const pressed = (event: Event) => {
		if (!(event.target instanceof Element)) return;
		const link = event.target.closest<HTMLAnchorElement>('a[href]');
		if (link) {
			if (!/^https?:$/.test(link.protocol)) return;
			const url = new URL(link.href);
			const from = place(link);
			if (from === 'search') search.now();
			send('link clicked', { name: link.closest('[data-languages]') ? 'Change language' : linkName(url, { page, step: !!link.closest('.map') }, site), place: from, to: url.origin + url.pathname + url.hash });
			return;
		}
		const demo = demoOf(event.target);
		if (demo) once('demo tried', { demo });
	};
	document.addEventListener('click', pressed, true);
	// The middle mouse button opens a new tab and is no `click`.
	document.addEventListener('auxclick', (event) => event.button === 1 && pressed(event), true);
	// Sliders, and choices made with the keyboard
	document.addEventListener('change', (event) => {
		const demo = event.target instanceof Element && demoOf(event.target);
		if (demo) once('demo tried', { demo });
	}, true);
	// Space and Enter on "Hold to jump" never become a click.
	document.addEventListener('keydown', (event) => {
		if ((event.key === ' ' || event.key === 'Enter') && event.target instanceof Element && event.target.closest('[data-jump]')) once('demo tried', { demo: 'Hold to jump' });
	}, true);
	document.addEventListener('toggle', (event) => {
		const question = event.target instanceof HTMLDetailsElement && event.target.open && event.target.dataset.question;
		if (question) once('question opened', { question });
	}, true);
}

function place(link: Element) {
	const part = link.closest<HTMLElement>('[data-part]')?.dataset.part;
	if (part) return part;
	if (link.closest('site-search')) return 'search';
	if (link.closest('footer')) return 'below the page';
	if (link.closest('nav.sidebar')) return 'menu';
	if (link.closest('header.header')) return 'top bar';
	if (link.closest('.right-sidebar')) return 'on this page';
	return 'text';
}

/** The things to play with, on the home page and in the docs. */
function demoOf(target: Element) {
	if (!target.closest('button, input, label')) return undefined;
	if (target.closest('[data-jump]')) return 'Hold to jump';
	if (target.closest('[data-loot]')) return 'Drop loot';
	if (target.closest('.game .switch')) return 'Before and after';
	const screens = target.closest<HTMLElement>('[data-screens]');
	if (screens) return `Screens: ${place(screens)}`;
	const play = target.closest<HTMLElement>('.play');
	return play ? (DEMOS[play.dataset.scene ?? play.localName] ?? play.dataset.scene ?? play.localName) : undefined;
}

/** Plain names for the moving parts of the docs. A small scene keeps its own name, such as `luck`. */
const DEMOS: Record<string, string> = {
	'step-player': 'Pick an answer',
	'look-closer': 'Look closer at a screen',
	'factory-film': 'Factory film',
	'tick-list': 'Checklist',
	fieldset: 'Plan choice',
};

/** The last part of the page that reached the middle of the window. */
function furthest() {
	const parts = [...document.querySelectorAll<HTMLElement>('[data-part], .sl-markdown-content h2[id]')];
	let last = -1;
	const watch = new IntersectionObserver((seen) => {
		for (const { isIntersecting, target } of seen) if (isIntersecting) last = Math.max(last, parts.indexOf(target as HTMLElement));
	}, { rootMargin: '0px 0px -50% 0px' });
	for (const part of parts) watch.observe(part);
	return () => (last < 0 ? 'top' : (parts[last].dataset.part ?? parts[last].id));
}

/** Tells what someone looked for once they stop typing, and if the search found anything. */
function searches(tell: (words: string, found: boolean) => void) {
	let input: HTMLInputElement | undefined;
	let timer: ReturnType<typeof setTimeout> | undefined;
	const now = () => {
		clearTimeout(timer);
		timer = undefined;
		const words = input?.value.trim().toLowerCase();
		// An email address or a long number is private, so it stays here.
		if (!words || words.length < 3 || /@|\d{5}/.test(words)) return;
		tell(words.slice(0, 80), !!input!.closest('site-search')?.querySelector('.pagefind-ui__result'));
	};
	document.addEventListener('input', (event) => {
		if (!(event.target instanceof HTMLInputElement) || !event.target.closest('site-search')) return;
		input = event.target;
		clearTimeout(timer);
		timer = setTimeout(now, 1500);
	}, true);
	return { now: () => timer !== undefined && now() };
}
