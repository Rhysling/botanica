import { getDb } from './db/index.ts';

import type { LinkItem } from '#lib/types.ts';

export type { LinkItem };

/** Links shown on the public Links page, in display order. */
export function publicLinks(): LinkItem[] {
	return getDb()
		.prepare(
			`SELECT LinkId AS linkId, Title AS title, Url AS url, Description AS description
			 FROM Links WHERE IsDeleted = 0 ORDER BY SortOrder, Title COLLATE NOCASE`
		)
		.all() as LinkItem[];
}
