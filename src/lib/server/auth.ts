// Sign-in: users, sessions and password-reset tokens.
//
// Sessions: a random token in an httpOnly cookie; the database keeps only its SHA-256.
// Admins sign in with email + password (scrypt). Customers sign in with email only while the
// store is disabled (agreed; an emailed sign-in link is recommended before the store goes live).
// A password is required for any @polson.com address and for any user with IsAdmin set.

import { createHash, randomBytes } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import { dev } from '$app/env';
import { getDb } from './db/index.ts';
import { fromNowDb, nowDb } from './time.ts';

export type SessionUser = { userId: number; email: string; fullName: string; isAdmin: boolean };

type UserRow = {
	UserId: number;
	Email: string;
	FullName: string | null;
	IsAdmin: number;
	PasswordHash: string | null;
};

export const SESSION_COOKIE = 'session';
const SESSION_DAYS = 14;
/** Sessions are extended when less than this many days remain. */
const RENEW_DAYS = 7;
const RESET_MINUTES = 60;

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
const newToken = () => randomBytes(32).toString('base64url');

export const EMAIL_RE = /^[a-zA-Z0-9_\-.+]+@[a-zA-Z0-9_\-.]+\.[a-zA-Z]{2,24}$/;

/** Staff addresses: polson.com and its subdomains. */
export function isStaffEmail(email: string): boolean {
	return /@([a-z0-9-]+\.)*polson\.com$/i.test(email.trim());
}

export function findUserByEmail(email: string): UserRow | undefined {
	return getDb().prepare('SELECT * FROM Users WHERE Email = ?').get(email.trim()) as UserRow | undefined;
}

export function findUserById(userId: number): UserRow | undefined {
	return getDb().prepare('SELECT * FROM Users WHERE UserId = ?').get(userId) as UserRow | undefined;
}

/** Whether signing in as this email needs a password. */
export function needsPassword(email: string, user: UserRow | undefined): boolean {
	return isStaffEmail(email) || user?.IsAdmin === 1;
}

/** Record a successful sign-in, creating the customer record if needed. Returns the user id. */
export function recordLogin(email: string, fullName: string, existing: UserRow | undefined): number {
	const db = getDb();
	const now = nowDb();
	const name = fullName.trim() || null;

	if (existing) {
		db.prepare(
			`UPDATE Users SET FullName = coalesce(@name, FullName), LastLoginDate = @now, LoginCount = LoginCount + 1
			 WHERE UserId = @id`
		).run({ name, now, id: existing.UserId });
		return existing.UserId;
	}

	const r = db
		.prepare(
			`INSERT INTO Users (Email, FullName, IsAdmin, CreatedDate, LastLoginDate, LoginCount)
			 VALUES (@email, @name, 0, @now, @now, 1)`
		)
		.run({ email: email.trim(), name, now });
	return Number(r.lastInsertRowid);
}

// --- sessions ---------------------------------------------------------------

export function startSession(cookies: Cookies, userId: number): void {
	const token = newToken();
	getDb()
		.prepare('INSERT INTO Sessions (Id, UserId, CreatedAt, ExpiresAt) VALUES (?, ?, ?, ?)')
		.run(sha256(token), userId, nowDb(), fromNowDb(SESSION_DAYS * 24 * 60));
	setCookie(cookies, token);
}

/** The signed-in user for this request's cookie, or null. Extends sessions that are past halfway. */
export function readSession(cookies: Cookies): SessionUser | null {
	const token = cookies.get(SESSION_COOKIE);
	if (!token) return null;

	const db = getDb();
	const id = sha256(token);
	const row = db
		.prepare(
			`SELECT s.ExpiresAt, u.UserId, u.Email, u.FullName, u.IsAdmin
			 FROM Sessions s INNER JOIN Users u ON (u.UserId = s.UserId)
			 WHERE s.Id = ?`
		)
		.get(id) as
		{ ExpiresAt: string; UserId: number; Email: string; FullName: string | null; IsAdmin: number } | undefined;

	if (!row || row.ExpiresAt <= nowDb()) {
		if (row) db.prepare('DELETE FROM Sessions WHERE Id = ?').run(id);
		cookies.delete(SESSION_COOKIE, { path: '/' });
		return null;
	}

	if (row.ExpiresAt < fromNowDb(RENEW_DAYS * 24 * 60)) {
		db.prepare('UPDATE Sessions SET ExpiresAt = ? WHERE Id = ?').run(fromNowDb(SESSION_DAYS * 24 * 60), id);
		setCookie(cookies, token);
	}

	return { userId: row.UserId, email: row.Email, fullName: row.FullName ?? '', isAdmin: row.IsAdmin === 1 };
}

export function endSession(cookies: Cookies): void {
	const token = cookies.get(SESSION_COOKIE);
	if (token) getDb().prepare('DELETE FROM Sessions WHERE Id = ?').run(sha256(token));
	cookies.delete(SESSION_COOKIE, { path: '/' });
}

/** Remove a user's other sessions (after a password change). */
export function endAllSessions(userId: number): void {
	getDb().prepare('DELETE FROM Sessions WHERE UserId = ?').run(userId);
}

/** Housekeeping: drop expired sessions and old reset tokens. */
export function purgeExpired(): void {
	const now = nowDb();
	const db = getDb();
	db.prepare('DELETE FROM Sessions WHERE ExpiresAt <= ?').run(now);
	db.prepare('DELETE FROM PasswordResets WHERE ExpiresAt <= ?').run(now);
}

function setCookie(cookies: Cookies, token: string) {
	cookies.set(SESSION_COOKIE, token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: !dev,
		maxAge: SESSION_DAYS * 24 * 60 * 60
	});
}

// --- password reset ---------------------------------------------------------

/** Create a one-hour, single-use reset token for a user. Returns the token to email. */
export function createResetToken(userId: number): string {
	const token = newToken();
	const db = getDb();
	// Only the newest link works.
	db.prepare('DELETE FROM PasswordResets WHERE UserId = ?').run(userId);
	db.prepare('INSERT INTO PasswordResets (TokenHash, UserId, CreatedAt, ExpiresAt) VALUES (?, ?, ?, ?)').run(
		sha256(token),
		userId,
		nowDb(),
		fromNowDb(RESET_MINUTES)
	);
	return token;
}

/** The user id a reset token belongs to, if it is unused and unexpired. */
export function checkResetToken(token: string): number | undefined {
	const row = getDb()
		.prepare('SELECT UserId, ExpiresAt, UsedAt FROM PasswordResets WHERE TokenHash = ?')
		.get(sha256(token)) as { UserId: number; ExpiresAt: string; UsedAt: string | null } | undefined;
	if (!row || row.UsedAt || row.ExpiresAt <= nowDb()) return undefined;
	return row.UserId;
}

/** Set a new password using a reset token; returns the user id, or undefined if the token is invalid. */
export function consumeResetToken(token: string, passwordHash: string): number | undefined {
	const db = getDb();
	return db.transaction(() => {
		const userId = checkResetToken(token);
		if (userId === undefined) return undefined;
		db.prepare('UPDATE PasswordResets SET UsedAt = ? WHERE TokenHash = ?').run(nowDb(), sha256(token));
		db.prepare('UPDATE Users SET PasswordHash = ? WHERE UserId = ?').run(passwordHash, userId);
		db.prepare('DELETE FROM Sessions WHERE UserId = ?').run(userId);
		return userId;
	})();
}

// --- login rate limit -------------------------------------------------------

const failures = new Map<string, { count: number; until: number }>();
const MAX_FAILURES = 8;
const WINDOW_MS = 15 * 60_000;

/** True if this key (ip|email) has failed too often recently. */
export function isLockedOut(key: string): boolean {
	const f = failures.get(key);
	if (!f) return false;
	if (Date.now() > f.until) {
		failures.delete(key);
		return false;
	}
	return f.count >= MAX_FAILURES;
}

export function noteFailure(key: string): void {
	const f = failures.get(key);
	if (!f || Date.now() > f.until) failures.set(key, { count: 1, until: Date.now() + WINDOW_MS });
	else f.count++;
}

export function clearFailures(key: string): void {
	failures.delete(key);
}
