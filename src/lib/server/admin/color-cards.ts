// Color Cards: a Word document with two cards per plant (one per column, one plant per page),
// for the plants carrying a flag. Port of BotanicaStoreBack.ColorCards (DocBuilder, CardBuilder),
// which used SautinSoft.Document; this uses the `docx` package. Same layout: US Letter landscape,
// margins 0.5/0.25/0.3/0.25 in, header and footer 0 in from the edge, two columns 0.25 in apart,
// Times New Roman, a Wingdings glyph, and a "PicPlaceholder" line where the picture is pasted in Word.

import {
	AlignmentType,
	ColumnBreak,
	Document,
	Footer,
	LineRuleType,
	Packer,
	PageBreak,
	PageOrientation,
	Paragraph,
	SymbolRun,
	Tab,
	TabStopType,
	TextRun,
	type IParagraphOptions
} from 'docx';
import { getDb } from '../db/index.ts';
import { lineSplit } from '#lib/plants.ts';

const TWIPS_PER_INCH = 1440;
const inch = (n: number) => Math.round(n * TWIPS_PER_INCH);
/** Points to twentieths of a point (line spacing, spacing before/after). */
const pt = (n: number) => n * 20;
const FONT = 'Times New Roman';

type CardPlant = {
	genus: string;
	species: string;
	family: string | null;
	description: string | null;
	plantSize: string | null;
	plantType: string | null;
	plantZone: string | null;
};

export type FlagSummary = { flag: string; plantCount: number; lastUpdate: string };

export function flagSummaries(): FlagSummary[] {
	return getDb()
		.prepare(
			'SELECT Flag AS flag, PlantCount AS plantCount, LastUpdate AS lastUpdate FROM vwFlagSummary ORDER BY LastUpdate DESC'
		)
		.all() as FlagSummary[];
}

export function plantsByFlag(flag: string): CardPlant[] {
	return getDb()
		.prepare(
			`SELECT Genus AS genus, Species AS species, Family AS family, Description AS description,
			        PlantSize AS plantSize, PlantType AS plantType, PlantZone AS plantZone
			 FROM Plants WHERE Flag = ? AND IsDeleted = 0
			 ORDER BY Genus COLLATE NOCASE, Species COLLATE NOCASE`
		)
		.all(flag) as CardPlant[];
}

/** Clear a flag from every plant (the "Kill Flag" link). Returns how many plants changed. */
export function removeFlag(flag: string): number {
	return getDb().prepare('UPDATE Plants SET Flag = NULL WHERE Flag = ?').run(flag).changes;
}

/** Paragraph formats from CardBuilder: centered, no indents, line spacing "at least". */
function para(lineAtLeast: number, spaceBefore = 0): Pick<IParagraphOptions, 'alignment' | 'spacing' | 'indent'> {
	return {
		alignment: AlignmentType.CENTER,
		indent: { left: 0, right: 0, firstLine: 0 },
		spacing: { line: pt(lineAtLeast), lineRule: LineRuleType.AT_LEAST, before: pt(spaceBefore), after: 0 }
	};
}

/** A bold Times New Roman run; size in points. */
const bold = (text: string, size: number) => new TextRun({ text, font: FONT, size: size * 2, bold: true });

/** One card. The second card of a plant ends the page; the first ends the column. */
function card(p: CardPlant, isLast: boolean): Paragraph[] {
	const [line1, line2] = lineSplit(p.genus, p.species);
	const out: Paragraph[] = [];

	// Picture placeholder (the first card has one more blank line above it).
	out.push(
		new Paragraph({
			...para(15),
			children: [new TextRun({ text: 'PicPlaceholder', break: isLast ? 1 : 2 }), new TextRun({ break: 2 })]
		})
	);

	out.push(new Paragraph({ ...para(28), children: [bold(line1, 28)] }));
	if (line2.trim()) out.push(new Paragraph({ ...para(24), children: [bold(line2, 24)] }));
	if (p.family?.trim()) out.push(new Paragraph({ ...para(15), children: [bold(p.family, 15)] }));

	// Wingdings glyph U+F0AF.
	out.push(
		new Paragraph({ ...para(15), children: [new SymbolRun({ char: 'F0AF', symbolfont: 'Wingdings', size: 72 })] })
	);

	if (p.description?.trim()) out.push(new Paragraph({ ...para(15), children: [bold(p.description, 15)] }));

	out.push(new Paragraph({ ...para(15, 6), children: [bold(p.plantSize ?? '', 15)] }));
	out.push(new Paragraph({ ...para(15), children: [bold(p.plantType ?? '', 15)] }));
	out.push(
		new Paragraph({
			...para(15),
			children: [bold(p.plantZone ?? '', 15), isLast ? new PageBreak() : new ColumnBreak()]
		})
	);

	return out;
}

function footer(year: number): Footer {
	const run = () => new TextRun({ text: `© ${year} Pamela Harlow`, font: FONT, size: 20 });
	return new Footer({
		children: [
			new Paragraph({
				alignment: AlignmentType.LEFT,
				spacing: { line: pt(12), lineRule: LineRuleType.AT_LEAST, before: 0, after: pt(12) },
				tabStops: [{ type: TabStopType.RIGHT, position: inch(10.5) }],
				children: [run(), new TextRun({ children: [new Tab()] }), run()]
			})
		]
	});
}

/** Build the .docx for these plants. */
export async function buildColorCards(plants: CardPlant[], year: number): Promise<Uint8Array> {
	const doc = new Document({
		creator: 'Botanica',
		title: 'Color Cards',
		sections: [
			{
				properties: {
					page: {
						// Portrait dimensions: the docx package swaps them for landscape (w=11in, h=8.5in).
						size: { width: inch(8.5), height: inch(11), orientation: PageOrientation.LANDSCAPE },
						// Header and footer 0" from the edge (Page Setup > Layout).
						margin: { top: inch(0.5), right: inch(0.25), bottom: inch(0.3), left: inch(0.25), header: 0, footer: 0 }
					},
					column: { count: 2, space: inch(0.25), equalWidth: true }
				},
				footers: { default: footer(year) },
				children: plants.flatMap((p) => [...card(p, false), ...card(p, true)])
			}
		]
	});
	return new Uint8Array(await Packer.toBuffer(doc));
}
