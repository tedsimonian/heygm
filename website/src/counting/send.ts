// PostHog itself, in a file of its own, so the page never waits for it.
import posthog from 'posthog-js/dist/module.slim.no-external';
import type { Site } from './names.mjs';

export type Facts = Record<string, string | number | boolean>;

/** `always` goes with every message, and `leaving` only with the one that says someone left the page. */
export function open({ token, host }: Site, always: Facts, leaving: () => Facts) {
	posthog.init(token, {
		api_host: host,
		defaults: '2026-08-30',
		// Nothing is stored in the browser, and nobody gets a profile.
		cookieless_mode: 'always',
		person_profiles: 'never',
		// Every page is a real page load, so one view per load is right.
		capture_pageview: true,
		capture_pageleave: true,
		// count.ts names the clicks that matter. No recording, no surveys, no extra scripts.
		autocapture: false,
		rageclick: false,
		capture_heatmaps: false,
		capture_dead_clicks: false,
		capture_performance: false,
		capture_exceptions: false,
		disable_session_recording: true,
		disable_surveys: true,
		disable_external_dependency_loading: true,
		// Zipping happens in the background, and a click that opens the next page would cut it off and lose what it holds.
		disable_compression: true,
		advanced_disable_flags: true,
		before_send: (event) => {
			if (event) Object.assign(event.properties, always, event.event === '$pageleave' ? leaving() : {});
			return event;
		},
	});
	// A link often ends the page, so its message leaves at once, in the way that outlives the page.
	return (event: string, facts: Facts) =>
		void posthog.capture(event, facts, event === 'link clicked' ? { send_instantly: true, transport: 'sendBeacon' } : undefined);
}
