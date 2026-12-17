import { listUsers, USER_SORTS, type UserSort } from '#lib/server/admin/users.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => {
	const sp = url.searchParams;
	const text = (sp.get('q') ?? '').trim().slice(0, 100);
	const s = sp.get('sort') ?? '';
	const sort: UserSort = Object.hasOwn(USER_SORTS, s) ? (s as UserSort) : 'userId';
	const desc = sp.get('desc') === '1';
	const users = listUsers(text, sort, desc);
	return { title: 'User Admin', text, sort, desc, users };
};
