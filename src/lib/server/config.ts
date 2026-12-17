import { DATA_DIR, PICS_DIR } from '$app/env/private';
import path from 'node:path';

const dataDir = path.resolve(DATA_DIR);

export const config = {
	/** Folder holding botanica.db. On Fly: the volume, /data. */
	dataDir,
	dbPath: path.join(dataDir, 'botanica.db'),
	/** Folder holding plant pictures. On Fly: /data/plantpics. */
	picsDir: path.resolve(PICS_DIR ?? path.join(dataDir, 'plantpics'))
};
