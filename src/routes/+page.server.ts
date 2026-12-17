import { featuredPlant } from '#lib/server/plants.ts';
import { nextEvent } from '#lib/server/calendar.ts';
import type { PageServerLoad } from './$types';

// The Analog magazine story announcement shows until this date.
const ANALOG_UNTIL = '2027-05-30';

export const load: PageServerLoad = () => {
	const nextSale = nextEvent();
	const today = new Date().toISOString().slice(0, 10);

	// 'first': announcement leads the right column; 'second': it follows the next sale.
	const announcement: 'first' | 'second' | 'none' =
		today > ANALOG_UNTIL ? 'none' : nextSale ? 'second' : 'first';

	// The season the "no events" message refers to: four months from now.
	const d = new Date();
	d.setMonth(d.getMonth() + 4);

	return {
		docTitle: 'Botanica',
		description:
			'Botanica: a Seattle specialty nursery featuring rare, choice, and unusual perennials, as well as many old favorites.',
		featured: featuredPlant(),
		nextSale,
		announcement,
		nextYear: d.getFullYear()
	};
};
