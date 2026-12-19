// Set a user's password from the command line (e.g. the first admin, or if email is down).
//
//   npm run set-password -- <email> [database]        (database defaults to $DATA_DIR/botanica.db or ./data/botanica.db)
//   On Fly:  fly ssh console -C "npm run set-password -- someone@polson.com"
//
// The password is read from the terminal without echoing. With --admin, also sets IsAdmin.

import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { hashPassword, passwordProblem } from '../src/lib/server/password.ts';

/** Piped (non-terminal) input not yet used by a prompt. */
const piped = { buf: '', ended: false };

const { values: opts, positionals } = parseArgs({
	allowPositionals: true,
	options: { admin: { type: 'boolean', default: false } }
});

const [email, dbArg] = positionals;
if (!email) {
	console.error('Usage: npm run set-password -- <email> [database] [--admin]');
	process.exit(2);
}

const dbPath = path.resolve(dbArg ?? path.join(process.env.DATA_DIR || './data', 'botanica.db'));
if (!fs.existsSync(dbPath)) {
	console.error(`Database not found: ${dbPath}`);
	process.exit(1);
}

const db = new Database(dbPath);
const user = db.prepare('SELECT UserId, Email, IsAdmin FROM Users WHERE Email = ?').get(email) as
	{ UserId: number; Email: string; IsAdmin: number } | undefined;

if (!user) {
	console.error(`No user with email ${email}. They must have signed in once (or be in the imported data).`);
	process.exit(1);
}

const pw = await readHidden(`New password for ${user.Email}: `);
const problem = passwordProblem(pw);
if (problem) {
	console.error(problem);
	process.exit(1);
}
if ((await readHidden('Repeat it: ')) !== pw) {
	console.error('The two passwords differ.');
	process.exit(1);
}

db.prepare('UPDATE Users SET PasswordHash = ?, IsAdmin = CASE WHEN ? THEN 1 ELSE IsAdmin END WHERE UserId = ?').run(
	await hashPassword(pw),
	opts.admin ? 1 : 0,
	user.UserId
);
db.prepare('DELETE FROM Sessions WHERE UserId = ?').run(user.UserId);
db.close();

console.log(
	`Password set for ${user.Email}${opts.admin || user.IsAdmin ? ' (admin)' : ''}. Their other sessions were signed out.`
);

/** Read a line from the terminal without echoing it. */
function readHidden(prompt: string): Promise<string> {
	return new Promise((resolve) => {
		const stdin = process.stdin;
		process.stdout.write(prompt);

		if (!stdin.isTTY) {
			// Piped input: one line per prompt. Lines that arrive together are kept for the next prompt.
			const next = () => {
				const i = piped.buf.indexOf('\n');
				if (i >= 0 || piped.ended) {
					const line = i >= 0 ? piped.buf.slice(0, i) : piped.buf;
					piped.buf = i >= 0 ? piped.buf.slice(i + 1) : '';
					stdin.off('data', onData);
					stdin.off('end', onEnd);
					stdin.pause();
					resolve(line.replace(/\r$/, ''));
					return true;
				}
				return false;
			};
			const onData = (d: string) => {
				piped.buf += d;
				next();
			};
			const onEnd = () => {
				piped.ended = true;
				next();
			};
			if (next()) return;
			stdin.setEncoding('utf8');
			stdin.on('data', onData);
			stdin.on('end', onEnd);
			stdin.resume();
			return;
		}

		let value = '';
		stdin.setRawMode(true);
		stdin.resume();
		stdin.setEncoding('utf8');
		const onKey = (ch: string) => {
			if (ch === '\r' || ch === '\n') {
				stdin.setRawMode(false);
				stdin.pause();
				stdin.off('data', onKey);
				process.stdout.write('\n');
				resolve(value);
			} else if (ch === '\u0003') {
				process.stdout.write('\n');
				process.exit(130);
			} else if (ch === '\u007f' || ch === '\b') {
				value = value.slice(0, -1);
			} else {
				value += ch;
			}
		};
		stdin.on('data', onKey);
	});
}
