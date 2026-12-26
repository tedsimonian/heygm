import { base } from '../site.config.mjs';

/** The address of a page in the language the reader is using. `locale` is undefined for English. */
export function pageUrl(locale: string | undefined, page: string) {
	return `${base}/${locale ? `${locale}/` : ''}${page}`;
}
