import { fail } from '@sveltejs/kit';
import { SITE_URL } from '$app/env/private';
import {
	EMAIL_RE,
	createResetToken,
	findUserByEmail,
	isLockedOut,
	isStaffEmail,
	noteFailure
} from '#lib/server/auth.ts';
import { sendMail } from '#lib/server/mail.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => ({
	title: 'Set Password',
	noindex: true,
	email: url.searchParams.get('email') ?? ''
});

export const actions: Actions = {
	default: async ({ request, getClientAddress }) => {
		const email = String((await request.formData()).get('email') ?? '').trim();
		if (!EMAIL_RE.test(email)) return fail(400, { email, error: "Email address doesn't look right." });

		// Limit how many reset emails one address can trigger.
		const key = `reset|${getClientAddress()}|${email.toLowerCase()}`;
		if (isLockedOut(key)) return fail(429, { email, error: 'Too many requests. Please wait 15 minutes.' });
		noteFailure(key);

		// Only staff accounts have passwords. Answer the same way whether or not the account
		// exists, so this form can't be used to discover addresses.
		const user = findUserByEmail(email);
		if (user && (user.IsAdmin === 1 || isStaffEmail(email))) {
			const token = createResetToken(user.UserId);
			const link = `${SITE_URL}/signin/reset?token=${token}`;
			try {
				await sendMail({
					to: user.Email,
					subject: 'Botanica: set your password',
					text:
						`Hello${user.FullName ? ' ' + user.FullName : ''},\n\n` +
						`Use this link within one hour to set your Botanica password:\n\n${link}\n\n` +
						`If you didn't ask for this, you can ignore this email.\n`
				});
			} catch (e) {
				console.error('Password email failed:', e);
				return fail(500, { email, error: 'The email could not be sent. Please try again later.' });
			}
		}

		return { sent: true, email };
	}
};
