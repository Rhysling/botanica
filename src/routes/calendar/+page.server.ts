import { futureEvents } from '#lib/server/calendar.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({
	title: 'Plant Sale Calendar',
	description: 'Upcoming Botanica plant sales in the Seattle area.',
	events: futureEvents()
});
