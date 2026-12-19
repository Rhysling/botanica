// The shopping-list email (HTML and text). Port of BotanicaStoreBack.Services.Mailer.WishListMessage;
// the HTML templates are the old ones, with values now HTML-escaped.

import body from './shopping-list.html?raw';
import plantRow from './shopping-list-plant-row.html?raw';
import potRow from './shopping-list-pot-row.html?raw';
import type { ListLine } from '../shopping-list.ts';

export type ListEmailInput = {
	fullName: string;
	email: string;
	lines: ListLine[];
	taxRate: number;
	siteUrl: string;
	now: Date;
};

const esc = (s: string) =>
	s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const n2 = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const n0 = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 0 });

/** Replace every [Key] in a template. Values must already be safe for HTML. */
function fill(template: string, values: Record<string, string>): string {
	return template.replace(/\[([A-Za-z]+)\]/g, (m, k: string) => (k in values ? values[k] : m));
}

/** Plants by name; within a plant, pot sizes by price (as before). */
function grouped(lines: ListLine[]): [string, ListLine[]][] {
	const names = [...new Set(lines.map((l) => l.plantName))].sort((a, b) => a.localeCompare(b));
	return names.map((n) => [n, lines.filter((l) => l.plantName === n).sort((a, b) => a.price - b.price)]);
}

export function shoppingListEmail(input: ListEmailInput) {
	const { fullName, email, lines, taxRate, siteUrl, now } = input;
	const name = fullName.trim() || email;
	const totalQty = lines.reduce((t, l) => t + l.qty, 0);
	const subtotal = lines.reduce((t, l) => t + l.qty * l.price, 0);
	const tax = subtotal * taxRate;
	const total = Math.round(subtotal * (1 + taxRate) * 100) / 100;
	const date = now.toLocaleDateString('en-US', { timeZone: 'America/Los_Angeles' });
	const year = now.toLocaleDateString('en-US', { timeZone: 'America/Los_Angeles', year: 'numeric' });
	const groups = grouped(lines);

	const details = groups
		.map(
			([plant, pots]) =>
				fill(plantRow, { PlantName: esc(plant) }) +
				pots
					.map((t) =>
						fill(potRow, {
							PotSize: esc(t.potDescription),
							Qty: String(t.qty),
							Price: t.price.toFixed(2),
							Ext: (t.price * t.qty).toFixed(2)
						})
					)
					.join('')
		)
		.join('');

	const html = fill(body, {
		Date: esc(date),
		Name: esc(name),
		Email: esc(email),
		Subtotal: n2(subtotal),
		TaxRate: n2(taxRate * 100),
		Tax: n2(tax),
		TotalQty: n0(totalQty),
		TotalAmount: n2(total),
		Year: year,
		SiteUrl: esc(siteUrl),
		SiteHost: esc(new URL(siteUrl).host),
		Details: details
	});

	const t: string[] = [];
	t.push(`Hi ${name},`, '');
	t.push('This is the list of plants you are interested in');
	t.push('purchasing from Botanica for pickup in the');
	t.push('Wallingford neighborhood of Seattle. There is no');
	t.push('obligation, and no payment is due.', '');
	t.push('I will contact you by email; please feel free to');
	t.push('email me at pamela@polson.com.', '');
	t.push(email.padEnd(36) + date.padStart(12), '');
	t.push('Plant / Pot Size             Qty  Price   Amount');
	for (const [plant, pots] of groups) {
		t.push(plant);
		for (const p of pots) {
			t.push(
				'  ' +
					p.potDescription.padEnd(25) +
					n0(p.qty).padStart(5) +
					n2(p.price).padStart(7) +
					n2(p.price * p.qty).padStart(9)
			);
		}
		t.push('');
	}
	t.push('Total'.padStart(39) + n2(subtotal).padStart(9));
	t.push(`Tax@ ${n2(taxRate * 100)}%`.padStart(39) + n2(tax).padStart(9));
	t.push('TOTAL'.padStart(27) + n0(totalQty).padStart(5) + n2(total).padStart(16), '');
	t.push('Thank you!', 'Pamela', '', `Botanica - ${siteUrl}`, '');

	return {
		subject: 'Your Plant List for Botanica',
		to: fullName.trim() ? `${fullName.trim().replace(/[<>",]/g, '')} <${email}>` : email,
		html,
		text: t.join('\n')
	};
}
