import { fail, redirect } from '@sveltejs/kit';
import {
	EMAIL_RE,
	clearFailures,
	findUserByEmail,
	isLockedOut,
	needsPassword,
	noteFailure,
	recordLogin,
	startSession
} from '#lib/server/auth.ts';
import { verifyPassword } from '#lib/server/password.ts';
import { safeNext } from '#lib/server/safe-next.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	const next = safeNext(url.searchParams.get('next'), '');
	if (locals.user) redirect(303, next || '/');
	return { title: 'Sign In', noindex: true, next };
};

export const actions: Actions = {
	default: async ({ request, cookies, getClientAddress }) => {
		const form = await request.formData();
		const email = String(form.get('email') ?? '').trim();
		const fullName = String(form.get('fullName') ?? '')
			.trim()
			.slice(0, 100);
		const pw = String(form.get('pw') ?? '');
		const next = safeNext(String(form.get('next') ?? ''), '');
		const values = { email, fullName, needPassword: false };

		if (!email) return fail(400, { ...values, error: 'Email required.' });
		if (!EMAIL_RE.test(email) || email.length > 254)
			return fail(400, { ...values, error: "Email address doesn't look right." });

		const key = `${getClientAddress()}|${email.toLowerCase()}`;
		if (isLockedOut(key))
			return fail(429, { ...values, needPassword: true, error: 'Too many attempts. Please wait 15 minutes.' });

		const user = findUserByEmail(email);

		if (needsPassword(email, user)) {
			if (!pw) return fail(400, { ...values, needPassword: true, error: '' });

			const ok = user ? await verifyPassword(pw, user.PasswordHash) : false;
			if (!ok) {
				noteFailure(key);
				const noPasswordYet = user && !user.PasswordHash;
				return fail(400, {
					...values,
					needPassword: true,
					error: noPasswordYet
						? 'No password is set for this account yet. Use "Set or reset password" below.'
						: 'Email/password incorrect.'
				});
			}
			clearFailures(key);
		}

		const userId = recordLogin(email, fullName, user);
		startSession(cookies, userId);

		const isAdmin = user?.IsAdmin === 1;
		redirect(303, next || (isAdmin ? '/admin' : '/'));
	}
};
