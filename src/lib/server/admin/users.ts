import { getDb } from '../db/index.ts';
import { formatPacific } from '../time.ts';

export type UserDetail = {
	userId: number;
	email: string;
	fullName: string;
	isAdmin: boolean;
	hasPassword: boolean;
	createdFormatted: string;
	lastLoginFormatted: string;
	loginCount: number;
	countAll: number;
	countPending: number;
	countClosed: number;
};

export const USER_SORTS = {
	userId: 'v.UserId',
	email: 'v.Email COLLATE NOCASE',
	fullName: 'v.FullName COLLATE NOCASE',
	createdDate: 'v.CreatedDate',
	lastLoginDate: 'v.LastLoginDate',
	countAll: 'v.CountAll',
	countPending: 'v.CountPending',
	countClosed: 'v.CountClosed'
} as const;

export type UserSort = keyof typeof USER_SORTS;

export function listUsers(text: string, sort: UserSort, desc: boolean): UserDetail[] {
	const args: Record<string, string> = {};
	let where = '';
	if (text) {
		args.any = '%' + text.replace(/[\\%_]/g, (c) => '\\' + c) + '%';
		where = `WHERE v.Email LIKE @any ESCAPE '\\' OR v.FullName LIKE @any ESCAPE '\\'`;
	}
	const rows = getDb()
		.prepare(
			`SELECT v.*, (u.PasswordHash IS NOT NULL) AS HasPassword
			 FROM vwUserDetails v INNER JOIN Users u ON (u.UserId = v.UserId)
			 ${where}
			 ORDER BY ${USER_SORTS[sort]} ${desc ? 'DESC' : 'ASC'}, v.UserId`
		)
		.all(args) as {
		UserId: number;
		Email: string;
		FullName: string | null;
		IsAdmin: number;
		HasPassword: number;
		CreatedDate: string;
		LastLoginDate: string;
		LoginCount: number;
		CountAll: number;
		CountPending: number;
		CountClosed: number;
	}[];

	return rows.map((r) => ({
		userId: r.UserId,
		email: r.Email,
		fullName: r.FullName ?? '',
		isAdmin: r.IsAdmin === 1,
		hasPassword: r.HasPassword === 1,
		createdFormatted: formatPacific(r.CreatedDate),
		lastLoginFormatted: formatPacific(r.LastLoginDate),
		loginCount: r.LoginCount,
		countAll: r.CountAll,
		countPending: r.CountPending,
		countClosed: r.CountClosed
	}));
}
