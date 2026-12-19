import { error, fail } from '@sveltejs/kit';
import { SHOPPING_LIST_BCC, SHOPPING_LIST_CC, SITE_URL, STORE_ENABLED, TAX_RATE } from '$app/env/private';
import { findUserById } from '#lib/server/auth.ts';
import { sendMail } from '#lib/server/mail.ts';
import { shoppingListEmail } from '#lib/server/email/shopping-list-email.ts';
import {
	addItem,
	availablePlantNames,
	availablePots,
	markEmailed,
	openListId,
	openListLines,
	readQty,
	setQty
} from '#lib/server/shopping-list.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	if (!STORE_ENABLED) error(404, 'Not found.');
	const base = { title: 'Shopping List', noindex: true, canonical: undefined };
	if (!locals.user) return { ...base, signedIn: false as const };

	const lines = openListLines(locals.user.userId);
	const plants = availablePlantNames();
	const pid = Number(url.searchParams.get('plantId'));
	const selected = plants.find((p) => p.plantId === pid) ?? null;

	return {
		...base,
		signedIn: true as const,
		who: locals.user.fullName ? `${locals.user.fullName} (${locals.user.email})` : locals.user.email,
		lines,
		taxRate: TAX_RATE,
		plants,
		selected,
		pots: selected ? availablePots(selected.plantId) : []
	};
};

function ids(form: FormData) {
	const plantId = Number(form.get('plantId'));
	const potSizeId = Number(form.get('potSizeId'));
	return Number.isInteger(plantId) && plantId > 0 && Number.isInteger(potSizeId) && potSizeId > 0
		? { plantId, potSizeId }
		: null;
}

export const actions: Actions = {
	add: async ({ request, locals }) => {
		if (!STORE_ENABLED || !locals.user) error(404, 'Not found.');
		const form = await request.formData();
		const key = ids(form);
		const qty = readQty(form.get('qty'), 1);
		if (!key) return fail(400, { error: 'Unknown plant or pot size.' });
		if (qty === undefined) return fail(400, { error: 'Quantity must be a whole number from 1 to 99.', ...key });
		const problem = addItem(locals.user.userId, key.plantId, key.potSizeId, qty);
		if (problem) return fail(400, { error: problem, ...key });
		return { added: true };
	},

	update: async ({ request, locals }) => {
		if (!STORE_ENABLED || !locals.user) error(404, 'Not found.');
		const form = await request.formData();
		const key = ids(form);
		const qty = readQty(form.get('qty'), 0);
		if (!key) return fail(400, { error: 'Unknown plant or pot size.' });
		if (qty === undefined) return fail(400, { error: 'Quantity must be a whole number from 0 to 99.', ...key });
		if (!setQty(locals.user.userId, key.plantId, key.potSizeId, qty))
			return fail(404, { error: 'That item is no longer on your list.' });
		return {};
	},

	remove: async ({ request, locals }) => {
		if (!STORE_ENABLED || !locals.user) error(404, 'Not found.');
		const key = ids(await request.formData());
		if (!key) return fail(400, { error: 'Unknown plant or pot size.' });
		setQty(locals.user.userId, key.plantId, key.potSizeId, 0);
		return {};
	},

	send: async ({ locals }) => {
		if (!STORE_ENABLED || !locals.user) error(404, 'Not found.');
		const userId = locals.user.userId;
		const wlId = openListId(userId);
		const lines = openListLines(userId);
		if (!wlId || !lines.length) return fail(400, { error: 'Your list is empty.' });

		const user = findUserById(userId);
		if (!user) error(404, 'Not found.');
		const mail = shoppingListEmail({
			fullName: user.FullName ?? '',
			email: user.Email,
			lines,
			taxRate: TAX_RATE,
			siteUrl: SITE_URL,
			now: new Date()
		});
		try {
			await sendMail({ ...mail, cc: SHOPPING_LIST_CC, bcc: SHOPPING_LIST_BCC, replyTo: 'pamela@polson.com' });
		} catch (e) {
			console.error(e);
			return fail(502, {
				error: "Your list couldn't be sent just now. Please try again; if it still doesn't work, let us know."
			});
		}
		markEmailed(wlId);
		return { sent: true };
	}
};
