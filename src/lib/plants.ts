// Plant helpers shared by server and browser code.

export type PicRef = { picId: number; key: string };

export const NO_PIC = '/assets/img/no-pic.jpg';

/** URL of one plant picture: /plantpics/p0001_02_220418-122523.jpg */
export function picUrl(plantId: number, pic: PicRef): string {
	return `/plantpics/p${String(plantId).padStart(4, '0')}_${String(pic.picId).padStart(2, '0')}_${pic.key}.jpg`;
}

/** Small picture (picId 0) and large pictures (picId > 0) from a plant's Pics JSON. */
export function picPaths(plantId: number, picsJson: string | null): { small: string; large: string[] } {
	let pics: PicRef[] = [];
	try {
		pics = picsJson ? (JSON.parse(picsJson) as PicRef[]) : [];
	} catch {
		pics = [];
	}

	const sm = pics.find((p) => p.picId === 0);
	return {
		small: sm?.key ? picUrl(plantId, sm) : NO_PIC,
		large: pics
			.filter((p) => p.picId !== 0 && p.key)
			.sort((a, b) => a.picId - b.picId)
			.map((p) => picUrl(plantId, p))
	};
}

/**
 * Split a plant name into two display lines, as the color cards do.
 * Ported from the old .NET app (ColorCards.Utils.LineSplit), so card names wrap as they always have.
 */
export function lineSplit(genusIn: string, speciesIn: string): [string, string] {
	const genus = genusIn.trim();
	const species = speciesIn.trim();
	const gl = genus.length;
	const sl = species.length;

	if (gl > 23) return [genus, species];
	if (gl + sl < 23) return [`${genus} ${species}`, ''];
	if (species.startsWith("'")) return [genus, species];

	let ix = species.indexOf(' ');
	if (ix > -1) {
		let firstWord = species.slice(0, ix);

		if (firstWord.length < 4) {
			// Try to include the second word too.
			const ix2 = species.indexOf(' ', ix + 1);
			if (ix2 > -1 && !species.slice(0, ix2).includes("'")) {
				ix = ix2;
				firstWord = species.slice(0, ix);
			}
		}

		const fl = firstWord.length;
		if ((sl > 25 && gl + fl < 28) || gl + fl < 23)
			return [`${genus} ${firstWord}`, species.slice(ix).trim()];
	}

	return [genus, species];
}
