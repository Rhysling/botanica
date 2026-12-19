import { MAILGUN_API_KEY, MAILGUN_BASE_URL, MAILGUN_DOMAIN, MAIL_FROM } from '$app/env/private';

export type Mail = {
	to: string;
	subject: string;
	text: string;
	html?: string;
	replyTo?: string;
	cc?: string;
	bcc?: string;
};

/**
 * Send an email through Mailgun's HTTP API.
 * Without MAILGUN_API_KEY (local development) the message is logged instead of sent.
 */
export async function sendMail(mail: Mail): Promise<void> {
	if (!MAILGUN_API_KEY) {
		const copies = [mail.cc && `Cc: ${mail.cc}\n`, mail.bcc && `Bcc: ${mail.bcc}\n`].filter(Boolean).join('');
		console.log(
			`\n--- Email (not sent: MAILGUN_API_KEY unset) ---\nTo: ${mail.to}\n${copies}Subject: ${mail.subject}\n\n${mail.text}\n---\n`
		);
		return;
	}

	const form = new FormData();
	form.set('from', MAIL_FROM);
	form.set('to', mail.to);
	form.set('subject', mail.subject);
	form.set('text', mail.text);
	if (mail.cc) form.set('cc', mail.cc);
	if (mail.bcc) form.set('bcc', mail.bcc);
	if (mail.html) form.set('html', mail.html);
	if (mail.replyTo) form.set('h:Reply-To', mail.replyTo);

	const res = await fetch(`${MAILGUN_BASE_URL}/${MAILGUN_DOMAIN}/messages`, {
		method: 'POST',
		headers: { Authorization: 'Basic ' + Buffer.from(`api:${MAILGUN_API_KEY}`).toString('base64') },
		body: form
	});

	if (!res.ok) {
		const body = await res.text().catch(() => '');
		throw new Error(`Mailgun refused the message: ${res.status} ${body.slice(0, 200)}`);
	}
}
