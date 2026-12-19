import { fail, redirect } from '@sveltejs/kit';
import { checkResetToken, consumeResetToken, findUserById, recordLogin, startSession } from '#lib/server/auth.ts';
import { hashPassword, passwordProblem } from '#lib/server/password.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => {
	const token = url.searchParams.get('token') ?? '';
	const userId = token ? checkResetToken(token) : undefined;
	const user = userId !== undefined ? findUserById(userId) : undefined;
	return { title: 'Set Password', noindex: true, token, valid: !!user, email: user?.Email ?? '' };
};

export const actions: Actions = {
	default: async ({ request, cookies }) => {
		const form = await request.formData();
		const token = String(form.get('token') ?? '');
		const pw = String(form.get('pw') ?? '');
		const pw2 = String(form.get('pw2') ?? '');

		const problem = passwordProblem(pw) || (pw !== pw2 ? 'The two passwords differ.' : '');
		if (problem) return fail(400, { error: problem });

		const userId = consumeResetToken(token, await hashPassword(pw));
		if (userId === undefined)
			return fail(400, { error: 'This link has expired or was already used. Ask for a new one.' });

		const user = findUserById(userId);
		if (user) recordLogin(user.Email, '', user);
		startSession(cookies, userId);
		redirect(303, user?.IsAdmin === 1 ? '/admin' : '/');
	}
};
