import sanitizeHtml from 'sanitize-html';

/** Sanitize admin-entered HTML (e.g. calendar descriptions) before rendering it with {@html}. */
export function cleanHtml(html: string | null | undefined): string {
	if (!html) return '';
	return sanitizeHtml(html, {
		allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img']),
		allowedAttributes: {
			...sanitizeHtml.defaults.allowedAttributes,
			a: ['href', 'name', 'target', 'rel'],
			img: ['src', 'alt', 'width', 'height'],
			'*': ['style']
		},
		transformTags: {
			// Links in descriptions open in a new tab, safely.
			a: sanitizeHtml.simpleTransform('a', { target: '_blank', rel: 'noopener noreferrer' })
		}
	});
}
