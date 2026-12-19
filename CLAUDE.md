# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Botanica (botanicaplants.com) is a plant nursery's site: a public plant list, calendar and links, plus admin pages for plants, prices, pictures and Color Cards (Word documents for printing plant labels). One **SvelteKit 3** app with a **SQLite** database, on one Fly.io machine. It replaced a Svelte SPA and a .NET API in December 2026; [MIGRATION.md](MIGRATION.md) records how and why.

## Commands

```bash
npm run dev          # Dev server on port 5050 (reads .env; copy .env.example)
npm run check        # svelte-check + TypeScript, including scripts/ and tests/
npm run build        # Production build into build/
npm run test:e2e     # Build, then Playwright tests on a throwaway copy of the data in .e2e/
npm run set-password -- someone@polson.com   # Set an admin's password (prompts)
npm run pics:sync    # Back up pictures to the bucket (--dry-run, --restore)
```

Run `npm run check` after every change. For changes to pages or forms, also run `npm run test:e2e` (needs a database and pictures: `E2E_SOURCE_DB`, `E2E_SOURCE_PICS`, defaults `data/botanica.db` and `public/plantpics`). `BASE_URL=https://botanicaplants.com npx playwright test` runs the read-only public tests against the live site.

Deploy: `fly deploy --ha=false` (exactly one machine: SQLite and the volume are single-writer). Backups and restore: [docs/restore.md](docs/restore.md).

## Architecture

- **Server code** lives in `src/lib/server/` and is the only place that touches the database, files or email. Routes call its functions from `+page.server.ts` loads and form actions. `src/lib/server/admin/` holds the admin-only modules.
- **Database:** plain SQL with `better-sqlite3`, no ORM. One connection from `getDb()` (`src/lib/server/db/index.ts`), WAL mode. Schema changes are new files in `src/lib/server/db/migrations/` listed in `migrate.ts` (tracked with `PRAGMA user_version`, run on start). Never edit a migration that has run in production. Table and column names are PascalCase, carried over from the old database; map rows to camelCase objects in the server module.
- **Timestamps** are stored as UTC text, `'YYYY-MM-DD HH:MM:SS'`, and shown in Pacific time (`src/lib/server/time.ts`). Calendar dates are plain dates.
- **Auth:** server-side sessions (random token in an httpOnly cookie, stored hashed). Admins are `@polson.com` users with `IsAdmin`; they have scrypt passwords, reset by an emailed one-hour link. Other users sign in with email only (they only need an account for the store). `src/hooks.server.ts` guards everything under `/admin` (pages, actions and endpoints), redirects `www` to the bare domain and old admin URLs to new ones, and sets security headers and `X-Robots-Tag: noindex` on any host but botanicaplants.com.
- **Forms** are real `<form method="POST">` with SvelteKit actions and `use:enhance`, so they work without JavaScript. Validate on the server; return `fail(400, { values, errors })`; redirect (303) after success. Admin editors are a native `<dialog>` (`AdminDialog.svelte`) opened by a `?edit=<id>` query parameter; use `keepScroll` (`src/lib/admin-forms.ts`) so saving doesn't jump to the top.
- **Pictures** are files in `PICS_DIR` (`/data/plantpics` on Fly), served by `src/routes/plantpics/[file]`. Names are `p{plantId:0000}_{picId:00}_{yyMMdd-HHmmss}.jpg`; `Plants.Pics` holds JSON `[{"picId":0,"key":"...","pvt":0}]`. picId 0 is the small picture. Deleting a picture only removes it from `Plants.Pics`; the file stays until Pic Audit archives orphans.
- **Plant URLs** are `/plants/{slug}`. Every plant's page is public, with a banner if it is unlisted; deleted plants are 404 except to admins, who get a banner and an Undelete button. Old `/plant/{slug}` links get a 301 for any plant that isn't deleted.
- **Store** (shopping list) is complete but off unless `STORE_ENABLED=true`; when off its routes return 404.
- **Email** goes through the Mailgun HTTP API (`src/lib/server/mail.ts`). Without `MAILGUN_API_KEY` it is printed to the log instead.
- **Backups:** Litestream replicates the database to a Tigris bucket (see `deploy/`); the app copies each uploaded picture to the bucket and reconciles nightly (`src/lib/server/backup/`).

## SvelteKit 3 specifics

This is SvelteKit 3, not 2; check the docs rather than assuming 2.x APIs.

- Environment variables are declared in `src/env.ts` (`defineEnvVars`) and imported from `$app/env/private`. `$app/env` gives `building`, `dev`, `version`. Add new settings to `src/env.ts` and `.env.example`, and to `fly.toml` `[env]` or `fly secrets`.
- Hooks types (`Handle`, `ServerInit`) come from `@sveltejs/kit/hooks`; `SubmitFunction` from `$app/forms`.
- `goto` takes `reset: false` (instead of `noScroll`/`keepFocus`) and `refreshAll` (instead of `invalidateAll`). Links use `data-sveltekit-reset="false"`.
- Named actions can sit beside other query parameters: `action="?q=x&/save"`.
- Import app code with the `#lib/...` alias and explicit `.ts` extensions. Node 24 runs `scripts/*.ts` directly (type stripping), so scripts can't use TypeScript-only syntax such as parameter properties or enums, and can't import modules that use `$app/...`.
- A locally run `node build` needs `ORIGIN=http://localhost:PORT`, or form posts are refused as cross-site. On Fly, `PROTOCOL_HEADER` handles this.

## Style

- **Svelte 5 runes** only (`$state`, `$derived`, `$effect`, `$props`).
- **Plain modern CSS**, no Sass or Tailwind. Global styles and theme variables (`--main-color` olive `#464505`, `--second-color` blue `#324373`, fonts) are in `src/app.css`; admin styles in `src/lib/admin.css`; components use scoped `<style>`.
- Native elements over libraries: `<dialog>` for modals, `confirm()` for destructive actions.
- Escape or sanitize anything user-entered that is rendered as HTML (`src/lib/server/sanitize.ts`; calendar descriptions allow a small set of tags).

## Data and secrets

Never commit `.env`, `data/`, `public/plantpics/`, `secrets/` or `.e2e/`. Production secrets are Fly secrets (`fly secrets list -a botanica`). To work on a copy of the live data, see [README.md](README.md).
