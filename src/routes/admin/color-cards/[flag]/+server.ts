import { error } from '@sveltejs/kit';
import { buildColorCards, plantsByFlag } from '#lib/server/admin/color-cards.ts';
import type { RequestHandler } from './$types';

// GET /admin/color-cards/{flag}: the Color Cards document for the plants carrying that flag.
export const GET: RequestHandler = async ({ params, locals }) => {
	// hooks.server.ts guards /admin; checked again because a +server route has no layout.
	if (!locals.user?.isAdmin) error(404, 'Not found.');

	const flag = params.flag.trim();
	if (!flag || flag.length > 2) error(404, 'Not found.');
	const plants = plantsByFlag(flag);
	if (!plants.length) error(404, `No plants have flag '${flag}'.`);

	const now = new Date();
	const p = Object.fromEntries(
		new Intl.DateTimeFormat('en-US', {
			timeZone: 'America/Los_Angeles',
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
			hour: '2-digit',
			minute: '2-digit',
			second: '2-digit',
			hourCycle: 'h23'
		})
			.formatToParts(now)
			.map((x) => [x.type, x.value])
	);
	const bytes = await buildColorCards(plants, Number(p.year));

	const safeFlag = flag.replace(/[^A-Za-z0-9_-]/g, '_');
	const fileName = `ColorCards_${safeFlag}_${p.year.slice(2)}${p.month}${p.day}-${p.hour}${p.minute}${p.second}.docx`;
	return new Response(bytes as BodyInit, {
		headers: {
			'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
			'Content-Disposition': `attachment; filename="${fileName}"`,
			'Cache-Control': 'private, no-store'
		}
	});
};
