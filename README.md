# Botanica

The site of Botanica, a specialty plant nursery: [botanicaplants.com](https://botanicaplants.com).

Visitors see the plants for sale, the calendar of plant sales, and links. Admins edit plants, prices and pictures, the calendar and links, and print Color Cards (plant labels, as a Word document). An online shopping list is built in but switched off.

It is one [SvelteKit](https://svelte.dev/docs/kit) app with a SQLite database, running on one [Fly.io](https://fly.io) machine (app `botanica`, region `sjc`) behind Cloudflare. The database and pictures live on the machine's volume and are backed up continuously to a Tigris bucket.

## Working on it

Needs Node 24 and, for anything on Fly, [flyctl](https://fly.io/docs/flyctl/) signed in to the account that owns the app.

```bash
npm install
cp .env.example .env
```

Get a copy of the live data (read-only for the site). Run in Git Bash after `export MSYS_NO_PATHCONV=1`, or in PowerShell:

```bash
fly ssh console -a botanica -C "sqlite3 /data/botanica.db \".backup /tmp/botanica-copy.db\""
fly ssh sftp get /tmp/botanica-copy.db data/botanica.db -a botanica
fly ssh console -a botanica -C "rm /tmp/botanica-copy.db"
```

`sftp get` won't overwrite: delete `data/botanica.db` first to refresh it. Pictures (about 1.2 GB) go in `public/plantpics`; copy them with `fly ssh sftp get /data/plantpics public/plantpics --recursive -a botanica` (the local folder must not exist yet), or run without them (pages show a placeholder).

```bash
npm run dev            # http://localhost:5050
```

Without a Mailgun key, emails are printed to the terminal. To sign in as an admin locally, give yourself a password: `npm run set-password -- you@polson.com`.

## Checking changes

```bash
npm run check          # types, Svelte and TypeScript
npm run test:e2e       # builds, then runs the browser tests on a throwaway copy in .e2e/
```

`npm run test:e2e` uses `data/botanica.db` and `public/plantpics` unless `E2E_SOURCE_DB` and `E2E_SOURCE_PICS` say otherwise. It never changes them. The public tests can also run against the live site: `BASE_URL=https://botanicaplants.com npx playwright test`.

## Deploying

```bash
fly deploy --ha=false
```

There must only ever be one machine. Settings are in `fly.toml` (`[env]`) and Fly secrets (`fly secrets list -a botanica`): the Mailgun key, the bucket keys, and `DB_REPLICA_PATH`. Setting a secret restarts the machine.

Admins set or reset their password with "Set or reset password" on the sign-in page (an emailed link, valid one hour), or `fly ssh console -a botanica -C "npm run set-password -- someone@polson.com"`.

## Backups and restore

See [docs/restore.md](docs/restore.md): what is backed up, how to check it, and how to restore the database, the pictures or the whole volume.

## Layout

| Path                                | What                                                               |
| ----------------------------------- | ------------------------------------------------------------------ |
| `src/routes/`                       | Pages, form actions and endpoints. Admin pages are under `admin/`. |
| `src/lib/server/`                   | Database, auth, email, pictures and backups: all server-side code. |
| `src/lib/components/`               | Svelte components.                                                 |
| `src/app.css`, `src/lib/admin.css`  | Styles (plain CSS).                                                |
| `src/env.ts`                        | Every setting the app reads, with its default.                     |
| `static/`                           | Fonts, images, icons.                                              |
| `scripts/`                          | `set-password`, `pics:sync`.                                       |
| `tests/e2e/`                        | Playwright tests.                                                  |
| `deploy/`, `Dockerfile`, `fly.toml` | The Fly machine: start script, Litestream config.                  |
| `MIGRATION.md`                      | How the site moved off Azure and the .NET API in December 2026.    |
