// Password hashing with Node's built-in scrypt. No SvelteKit imports, so scripts/ can use it.
// Stored form: scrypt$<N>$<r>$<p>$<salt base64>$<hash base64>

import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';

const N = 2 ** 15;
const r = 8;
const p = 1;
const KEYLEN = 64;
const MAXMEM = 64 * 1024 * 1024;

export const MIN_PASSWORD_LENGTH = 10;

function derive(password: string, salt: Buffer, opts: ScryptOptions): Promise<Buffer> {
	return new Promise((resolve, reject) =>
		scrypt(password.normalize('NFKC'), salt, KEYLEN, opts, (err, key) => (err ? reject(err) : resolve(key)))
	);
}

export async function hashPassword(password: string): Promise<string> {
	const salt = randomBytes(16);
	const key = await derive(password, salt, { N, r, p, maxmem: MAXMEM });
	return `scrypt$${N}$${r}$${p}$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(password: string, stored: string | null | undefined): Promise<boolean> {
	if (!stored) return false;
	const parts = stored.split('$');
	if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
	const [, n, rr, pp, saltB64, hashB64] = parts;
	const expected = Buffer.from(hashB64, 'base64');
	const key = await derive(password, Buffer.from(saltB64, 'base64'), {
		N: Number(n),
		r: Number(rr),
		p: Number(pp),
		maxmem: MAXMEM
	});
	return key.length === expected.length && timingSafeEqual(key, expected);
}

/** A reason the password is not acceptable, or '' if it is. */
export function passwordProblem(password: string): string {
	if (password.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
	if (password.length > 200) return 'That password is too long.';
	return '';
}
