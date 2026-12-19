# Botanica Migration Plan

Agreed 2026-12-17. Consolidate **BotanicaStoreFront** (Svelte 5 SPA) and **BotanicaStoreBack** (.NET 10 API, `D:\aa-dev\BotanicaStoreBack`) into one **SvelteKit 3.x** app, moved from Azure to **Fly.io** (`botanica.fly.dev`, region `sjc`), then point `botanicaplants.com` at it.

Work happens on the `migration` branch of this repo.

> **Done 2026-12-17.** botanicaplants.com runs on the new app. This file is now the record of the move; for working on the app see [README.md](README.md) and [CLAUDE.md](CLAUDE.md). Scripts and folders named below that were only for the move (`legacy/`, `scripts/import-legacy-db.ts`, `scripts/compare-legacy.ts`) were deleted in phase 9 and remain in git history.

## Current state (as found)

- Production back end already runs on **SQLite** (`Db\BotanicaProdSqlite.db` in the Azure app folder, on the back end's `SQLite` branch). There is no Azure SQL Server conversion to do. _(Confirmed in phase 7: the old API on the production data matched the new app.)_
- Views broken by the SQL Server → SQLite move were fixed in back-end commit `3ea89cf` (`Db/fix-views-2026-12-17.sql`). Never applied to the old production database: not needed, since the new app has its own views and the old database is retired.
- Images: ~1 GB, ~1,740 JPEGs in `wwwroot/plantpics`, named `p{plantId:0000}_{picId:00}_{yyMMdd-HHmmss}.jpg` (`picId` 0 = small). No server-side resizing.
- Admin sign-in: `@polson.com` address + `Users.IsAdmin` + one shared password (`BotanicaStoreAdminPw`). Customers sign in with email (+ name) only.
- Color Cards: built in code with the paid sautinsoft library; text only, Letter landscape, two columns.
- Email: Mailgun, domain `polson.com`, from `pamela@polson.com`. Tax rate 10.25%.

## Decisions

### Platform

- Fresh **SvelteKit 3.x** scaffold at the repo root, `adapter-node`, Node 24, TypeScript. Current `src/` moves to `legacy/` for reference during porting and is **deleted before merge**.
- Docker on Fly: **one machine, one volume** (3 GB, mounted at `/data`). No horizontal scaling; deploys cause a few seconds of downtime.
- Axios, custom router, `bust.js` and injected globals (`baseURL`, `appIsProduction`, `appVersionKey`) are removed. Data loads through `load` functions, form actions and `+server.ts` routes.
- **Styling:** modern CSS (native nesting, custom properties), hard-coded breakpoints. No Sass, no Tailwind. Similar look and feel; not pixel-perfect.
- SweetAlert2 replaced by native `<dialog>`. Google Sign-In dropped.

### Data

- SQLite on the volume (`/data/botanica.db`), **WAL mode**, via **better-sqlite3** with **plain SQL** and hand-written types (no ORM). Replaces `src/types/models.d.ts`.
- Text columns where case should not matter (emails, names used for lookup or sorting) get `COLLATE NOCASE`.
- Migration script: take the production `.db`, apply schema changes (new columns, collations, password table), and verify row counts and spot values against the old site.

### Images

- Stored on the volume (`/data/plantpics`), same filenames; served by the app with long-lived cache headers (filenames carry a version key).
- Keep current delete behaviour: deleting a picture removes only the DB entry; Pic Audit moves orphan files aside.

### URLs

- Plant pages: **`/plants/{slug}`** using the existing unique `Plants.Slug` (e.g. `verbena-bonariensis-2`). Slugs are set once on first save and are not changed on rename.
- Only listed, non-deleted plants are served publicly; anything else returns 404.
- Old permalinks `/plant/{slug}` → **301** to `/plants/{slug}`, **for listed plants only** (otherwise 404), so the redirect can't be used to enumerate. (The old app already used slugs; there were no `?id=` links.) `/plant` → `/plants`.
- Pages rendered on the server, with per-plant title, description and social-preview image, plus `sitemap.xml`. Existing `robots.txt` and `noai` / `tdm-reservation` rules kept.

### Auth

- Server-side sessions in an `httpOnly`, `Secure`, `SameSite=Lax` cookie (replaces JWT in `localStorage`).
- **Admins:** `@polson.com` address and `IsAdmin` set. Each admin has their own password, stored as a hash. Passwords are set and reset by an emailed link (Mailgun), valid for one hour, single use. No existing passwords are migrated.
- **Customers:** email-only sign-in kept while the store is disabled. An emailed sign-in link is recommended before the store is re-enabled.

### Store

- Store (wish list / shopping list) is ported in full but **disabled by an environment setting**. Tax rate becomes a config value.

### Color Cards

- Rebuilt with the free `docx` npm library to match the current layout. Removes the sautinsoft dependency.

### Email

- Mailgun HTTP API, same domain and sender. API key in Fly secrets.

### Secrets (Fly secret store)

- Session signing key, Mailgun API key, Tigris/Litestream credentials, store-enabled flag, any others found during porting.

### Backups

- **Database:** Litestream replicating continuously to a **Tigris** bucket; plus **daily Fly volume snapshots**.
- **Images:** nightly sync of `/data/plantpics` to the same Tigris bucket.
- A written restore procedure, tested once before go-live.

### Domain

- **Bare domain `botanicaplants.com` is primary.** `www` → bare domain redirect is done **in the app** (`hooks.server.ts`), not by Cloudflare rules.
- Cloudflare proxy stays on. Fly certificates for both names validated with `_acme-challenge` CNAME records. Cloudflare SSL/TLS mode must be **Full (strict)** to avoid redirect loops.
- Lower DNS TTL a day before cutover.

### Testing

- Short Playwright suite: main public pages, sign-in, admin edits, Color Cards download, old-URL redirects.
- Data comparison script (old vs new counts and sample values).

## Phases

1. **Inventory back end:** every endpoint, query, view and rule to port. _(Largely done.)_
2. **Scaffold:** SvelteKit, SQLite schema, data migration script, `legacy/` folder.
3. **Public pages:** home, plants, plant detail, calendar, links, about, contact; redirects; SEO.
4. **Sign-in and admin pages:** sessions, password set/reset, all admin screens.
5. **Color Cards, image upload, email.**
6. **Fly setup:** volume, secrets, Litestream, snapshots, image sync; deploy to `botanica.fly.dev`.
7. **Side-by-side testing** against production.
8. **Cutover:** stop the Azure app, final FTP copy of `.db` and images, migrate, verify, switch DNS.
9. **Docs:** update `CLAUDE.md`/`README.md`; delete `legacy/`; archive the back-end repo.

## Progress

### Phase 2 — scaffold and data (done, 2026-12-17)

- SvelteKit 3.5 scaffold (`sv create`, minimal, TypeScript, `adapter-node`). Old SPA moved to `legacy/`; public assets moved to `static/`.
- SvelteKit 3 differences from 2.x to remember: config lives in `vite.config.ts` (no `svelte.config.js`); `$app/environment` is now `$app/env`; environment variables are declared in `src/env.ts` with `defineEnvVars` and imported from `$app/env/private`; the scaffold imports `src/lib` as `#lib` (via `package.json` "imports").
- Database code in `src/lib/server/db/`: `index.ts` (single connection, WAL, opens and migrates on first use), `migrate.ts` (`PRAGMA user_version`), `migrations/NNN_*.ts` (SQL as strings, so both the app and Node scripts can load them).
- Schema `001_initial`: all legacy tables; `COLLATE NOCASE` on emails, names, slugs, flags; unique `Users.Email` and `Plants.Slug`; `Plants` uses `AUTOINCREMENT`; new `Users.PasswordHash`, `Sessions`, `PasswordResets`; views fixed for SQLite, with the price-text logic in one view, `vwPlantPriceText`. `vwWishListEmail`/`vwWishListEmailItems` were dropped (simple joins; the app queries directly). `vwWishListFlat` now joins `Plants` on the wish-list item, so items whose price row was removed still appear (the old join dropped them).
- Timestamps: `TEXT 'YYYY-MM-DD HH:MM:SS'` in UTC, as the .NET app stored them (`src/lib/server/time.ts`); fractional seconds dropped on import. (Corrected in phase 4: phase 2 assumed Pacific.)
- `scripts/import-legacy-db.ts` (`npm run db:import`): builds `data/botanica.db` from a legacy `.db`, checks duplicates first, verifies row counts and integrity, and with `--pics` lists missing picture files. Tested on the dev copy of production: all 13 tables matched, all views matched the fixed back-end views, 1,735/1,735 pictures present.
- `/healthz` for Fly health checks. Placeholder home page reads the database.

### Phase 3 — public pages (done, 2026-12-17)

- Pages: `/` (home), `/plants`, `/plants/{slug}`, `/calendar`, `/links`, `/about`, `/contact`; layout with header, sticky (headroom) nav with dropdown and mobile menu, footer with build stamp. All rendered on the server; styles ported from Sass to plain CSS (`src/app.css` + component styles).
- `/plants` filter and page live in the URL (`?q=&nwn=1&avail=1&page=2`): filtering runs on the server, 25 per page, works without JavaScript, and Back/bookmarks work. Same matching rules as before (genus/species start, family/description contain).
- Plant pictures served by `/plantpics/{file}` from `PICS_DIR` with a one-year immutable cache; strict filename check. Placeholder moved to `static/assets/img/no-pic.jpg`.
- SEO: per-page titles and descriptions, canonical links, Open Graph tags on plant pages, `/sitemap.xml` (listed plants with last-update dates), `Sitemap:` line in `robots.txt`.
- `www.` host → bare domain 301 in `hooks.server.ts` (only for `www.` + the `SITE_URL` host); basic security headers.
- Calendar descriptions sanitized on the server (`sanitize-html`); links open in a new tab with `rel="noopener noreferrer"`.
- New env vars: `SITE_URL` (default `https://botanicaplants.com`), `STORE_ENABLED` (default off; shows the home-page "Shop Online" card).
- Fixed from the old app: the picture viewer's right arrow went backwards; the viewer could open on a stale picture index. The viewer is now a native `<dialog>`.
- Small changes: plant names in the list link to the plant page; the plant page also shows availability and a "See all plants" link; Permalinks open in the same tab (list state is in the URL now); phone number is a `tel:` link.
- SvelteKit 3 notes: `Handle` is imported from `@sveltejs/kit/hooks`; `redirect()` to another origin needs `{ external: [...] }`.
- Not yet: user bar (sign-in, shopping-list summary) — phase 4.

### Phase 4 — sign-in and admin pages (done, 2026-12-17)

- Sign-in at `/signin` (plus `/signin/forgot`, `/signin/reset`, POST `/signout`). Email only for customers; a password is required for `@polson.com` addresses (and subdomains) and for any admin. Passwords are hashed with scrypt; at least 10 characters.
- Sessions: random token in an httpOnly `session` cookie (SameSite=Lax, Secure outside dev); only its SHA-256 is stored (`Sessions`). 14 days, renewed when under 7 days remain. Expired sessions and reset tokens are purged hourly.
- Password reset: emailed link, valid 60 minutes, single use, stored hashed (`PasswordResets`); sent only for staff/admin accounts, and the page answers the same whether or not the account exists. Setting a password signs out the user's other sessions. Failed sign-ins and reset requests are rate-limited (8 per 15 minutes per address and email; in memory).
- `npm run set-password -- <email> [database] [--admin]` sets a password from the command line (the first admin, or when email is down). Reads from the terminal without echo, or one line per prompt from piped input.
- Email through the Mailgun HTTP API (`src/lib/server/mail.ts`). New env vars `MAILGUN_API_KEY` (secret), `MAILGUN_DOMAIN`, `MAILGUN_BASE_URL`, `MAIL_FROM`. With no key, emails go to the server log.
- Admin pages under `/admin` (guarded in `hooks.server.ts` and again in the admin layout; never indexed): Plant Admin (`/admin/plants`), Availability, Calendar Admin, Links Admin, Shopping Lists, Users. Old admin paths (`/plant-admin`, …) 301 to the new ones.
- Admin lists filter and page on the server, with the filter in the URL. Plant Admin remembers its last filter in a cookie (`?clear=1` or Cancel forgets it). Editors are native `<dialog>`s opened by `?edit=id|new`; all changes are form actions (validated on the server, errors shown in the dialog). Deleting a plant asks for confirmation and stays a soft delete.
- Admins can preview unlisted plants at `/plants/{slug}` (with a "not listed" banner, not indexed); everyone else gets 404.
- New plants get their slug from `genus species id`, with the same rules as the .NET app's Slugify setup (checked against the existing slugs; the 45 that differ are plants renamed after their slug was set). Slugs never change on rename, so links keep working.
- Timestamps are stored in UTC and shown in Pacific time (`9/6/26 8:58 AM PDT`); placeholder dates before 1990 show as "None". Calendar dates are plain dates.
- The robots meta tag moved from `app.html` to the root layout so admin, sign-in and preview pages can say `noindex`.
- Users admin also shows which users are admins and which have a password.
- Tested on a copy of the database with the built server: sign-in (wrong password, missing password, cross-origin POST rejected), reset (mismatch, success, reuse refused, old sessions ended), sign-out, admin guard for visitors and customers, and every admin action.
- Not yet: picture upload/delete ("Edit Pictures"), Pic Audit, Color Cards, the store pages — phase 5.

### Phase 5 — pictures, Color Cards, store (done, 2026-12-17)

- Pictures: "Edit Pictures" in Plant Admin opens `/admin/plants/{id}/pictures` (a page rather than a dialog). Drop a JPEG on a box or click it to choose a file; without JavaScript it is a plain file input. Uploads are saved as sent (size them first, as before), up to 15 MB, and must really be JPEGs. Each upload gets a new key (`yyMMdd-HHmmss`, Pacific), so cached copies never go stale; files are written to a temporary name and renamed.
- Deleting a picture still only removes it from the plant, as agreed. `/admin/pic-audit` lists orphan files (with a sample) and plants whose listed pictures are missing (linking to their picture page), and "Archive Orphans" moves orphans to `plantpics/orphans/`.
- Uploads need adapter-node's `BODY_SIZE_LIMIT` raised (default 512K): set `BODY_SIZE_LIMIT=16M` on Fly (phase 6).
- Color Cards at `/admin/color-cards`: the flag list (plants, last update), Go to List, Make Cards (downloads `ColorCards_{flag}_{yyMMdd-HHmmss}.docx`) and Kill Flag. The document is built with the `docx` package to the old layout: Letter landscape, same margins, two columns, two cards per plant, Times New Roman sizes, the Wingdings glyph, "PicPlaceholder" lines and the © footer. Checked by reading the generated XML; not yet opened in Word.
- Store (only with `STORE_ENABLED=true`; otherwise `/shopping-list` and its actions are 404 and nothing links to it):
  - `/shopping-list`: the open list grouped by plant with quantity edit/remove, subtotal, estimated tax and total, "Add a Plant" (choose a plant, then add pot sizes), pot-size picture, and "Send My List". Visitors who are not signed in see a short explanation and a sign-in link.
  - The user bar shows "Your list has N items" / "Start your shopping list" (signed in) or "Shop online for pickup. Learn more..." (not signed in). On `/plants`, availability links to the list for that plant.
  - Fixed from the old API: the list and the price are decided on the server (the old endpoints trusted a list id and price from the browser, so anyone signed in could change any list). A list is created when its first item is added, not on every visit. Only listed plants with an available price can be added; quantities are 1–99.
  - The email is the old template (HTML and text) with values HTML-escaped, the "intersted" typo fixed, and the logo fixed (the old image link was a 404). It goes to the customer, Cc `SHOPPING_LIST_CC` (default Pamela), optional Bcc `SHOPPING_LIST_BCC`, Reply-To Pamela. The list is marked emailed only after Mailgun accepts it.
  - New env vars: `TAX_RATE` (default 0.1025), `SHOPPING_LIST_CC`, `SHOPPING_LIST_BCC`.
- Tested with the built server, a copy of the database and a scratch pictures folder: uploads (small, big, replacing, not-a-JPEG refused), delete, audit and archive; Color Cards page, download, unknown flag, visitors refused; the store on and off, add/update/remove, another user's list untouched, a price sent by the browser ignored, the email (text logged; HTML rendered and checked for unfilled fields and escaping).

### Phase 6 — Fly setup (done)

- Same shape as Crosserator's working setup: `Dockerfile` (Node 24, Litestream 0.5.20 checked against its SHA-256, `sqlite3` for inspection), `deploy/start.sh` (imports `/data/IMPORT.db`, restores on request via `/data/RESTORE`, restores a new empty volume from the bucket, then runs `litestream replicate -exec "node build"`), `deploy/litestream.yml`, `fly.toml`, `.dockerignore`, `.gitattributes` (LF for files used in the container).
- `fly.toml`: one always-on `shared-cpu-1x` 512 MB machine in `sjc`; 3 GB volume `data` at `/data` with daily snapshots kept 7 days; `/healthz` check; `BODY_SIZE_LIMIT=16M`; `STORE_ENABLED=false`.
- The request origin comes from the Host header and Fly's `X-Forwarded-Proto` (`PROTOCOL_HEADER`), not a fixed `ORIGIN`, so forms work on both `botanica.fly.dev` and `botanicaplants.com`. Any host other than `SITE_URL`'s gets `X-Robots-Tag: noindex`, so `botanica.fly.dev` is never indexed. `ADDRESS_HEADER=fly-client-ip` for the sign-in rate limit.
- Picture backups (`src/lib/server/backup/`): each upload is copied to the bucket under `plantpics/` at once; the whole folder is reconciled 2 minutes after start and nightly at 03:15 Pacific. Add-only: nothing is deleted from the bucket. `npm run pics:sync` (`--dry-run`, `--restore`) does the same by hand. New dependency `@aws-sdk/client-s3`.
- No session-signing secret is needed: session tokens are random and stored hashed.
- `docs/restore.md`: what is backed up, how to check it, restore (latest or point in time), import, rebuild after losing the volume, restore from a snapshot.
- `allowScripts` sets `better-sqlite3` to `false`: it ships prebuilt binaries, and its fallback `node-gyp` build fails in the slim image (no Python).
- On Fly (2026-12-17): bucket `botanica-backup` (Tigris), volume `data` (3 GB, `sjc`), one machine. The production site was suspended, so the **production data** was loaded now instead of test data: the production database, converted with `db:import` (all 13 tables matched; 1,680 plants, 118 listed; 1,951 pictures referenced, none missing), imported through `/data/IMPORT.db` with `DB_REPLICA_PATH=db-20261217`; 2,048 pictures (1,988 plus 60 in `orphans/`, 1.2 GB) copied to `/data/plantpics` and synced to the bucket. A test restore from the backup passed the integrity check. Cutover needs no second data migration unless production data changes first.
- Done by the owner: `MAILGUN_API_KEY` set as a Fly secret; admin password set.

### Phase 7 — side-by-side testing (automated checks done; owner review open)

The production site is suspended, so "side by side" means the old .NET API and old SPA run locally on a copy of the production database, next to the new app on the migrated copy.

- **Data comparison** (`scripts/compare-legacy.ts`, deleted with `legacy/` in phase 9): calls each old API endpoint and the new server function that replaces it, and compares every row field by field: listed plants, plant pages, featured plant, calendar (upcoming, next, all), links, admin plants, Color Cards flags, price summaries and matrices, users, shopping lists and items, store availability, pic audit. On production data (with identical test rows added to both copies, so upcoming events, prices and open lists are covered too): **all 19 comparisons match**. A planted difference is reported, so the check is real. How to run it is in the file's header.
  - Two deliberate differences are allowed for: plant names now sort ignoring case (the old view put "Dierama Pulcherrimum" before "Dierama igneum"), and the old plant-by-slug endpoint returned no availability (its page took it from the list).
- **Browser tests** (Playwright, `tests/e2e/`, `playwright.config.ts`): 39 tests.
  - Public (25): home, plant list paging and search, plant page and picture, picture dialog, calendar/links/about/contact, 404s, store off, sitemap, `X-Robots-Tag`, old `/plant/...` and old admin URLs, sign-in redirect, cross-site form post refused.
  - Admin (14): wrong password, sign-in, edit plant (dialog, save, Escape, required field), prices shown publicly, unlist/relist and admin preview, unlisted plant hidden, calendar add (HTML sanitized, shown on home page), links add/delete, Color Cards download (.docx) and kill flag, picture upload (non-JPEG refused) and delete, pic audit, users filter, sign out, customer kept out of admin.
  - `npm run test:e2e` builds and runs all of them on a throwaway copy in `.e2e/` (`E2E_SOURCE_DB`, `E2E_SOURCE_PICS` choose the data; default `data/botanica.db`, `public/plantpics`). `BASE_URL=https://botanica.fly.dev npx playwright test` runs the public ones against the deployed site. **All pass locally on production data and against botanica.fly.dev.** New dev dependency `@playwright/test`; `tests/` is type-checked.
  - A local `node build` needs `ORIGIN=http://localhost:PORT`: without it the Node adapter assumes https and refuses form posts. Not needed on Fly (`PROTOCOL_HEADER`).
- **Screenshots**, old SPA vs new app on the same data, 22 pairs (public pages at desktop and phone width, all admin pages): nearly identical. Seen so far: the new plant page adds availability, a "See all plants" link and highlights Plants in the menu; the next-sale title on the home page is dark grey instead of olive; admin lists wrap a little tighter.
- The screenshots were deleted with the other temporary copies of production data after the cutover.

### Phase 8 — cutover (done, 2026-12-17)

The production data is already on Fly (phase 6), and the old site has been suspended since then, so no second copy is needed. Cutover is the domain.

- Fly certificates for `botanicaplants.com` and `www.botanicaplants.com`: issued (Let's Encrypt, renewed by Fly; keep the validation records).
- Cloudflare (owner), in this order:
  1. Validation records, **DNS only (grey cloud)**:
     - `CNAME _acme-challenge` → `botanicaplants.com.wknd8le.flydns.net`
     - `CNAME _acme-challenge.www` → `www.botanicaplants.com.wknd8le.flydns.net`
     - `TXT _fly-ownership` → `app-wknd8le`
     - `TXT _fly-ownership.www` → `app-wknd8le`
  2. Wait until `fly certs check botanicaplants.com -a botanica` (and `www.`) shows the certificate issued.
  3. Remove any Cloudflare redirect rule or page rule between `www` and the bare domain: the app now sends `www` to the bare domain, and a rule going the other way would loop.
  4. SSL/TLS mode **Full (strict)**.
  5. Replace the old records for `@` and `www` with, **proxied (orange cloud)**: `A` → `66.241.125.101` and `AAAA` → `2a09:8280:1::25a:d57d:0`, for both names.
- DNS switched by the owner the same day. Checked through Cloudflare: both names over https; `www` and `http://` give 301 to `https://botanicaplants.com/...` (path and query kept); no `X-Robots-Tag` and robots `index, follow` on the bare domain; sitemap (124 URLs), plant pages, pictures, logo, old `/plant/...` and old admin URLs; same-site form posts accepted, cross-site refused (403). Public Playwright tests: 25/25 on `https://botanicaplants.com` and on `botanica.fly.dev`. Fly logs clean, Litestream replicating.
- Cloudflare adds two things to pages: email obfuscation (mailto links still work, checked after client-side navigation too) and the Web Analytics beacon. The tests ignore the beacon's load errors, since tracker-blocking DNS stops it.
- Note: behind Cloudflare, the client address the sign-in rate limit uses (`fly-client-ip`) is Cloudflare's edge, not the visitor. Harmless in practice (key is address + email). Switching to `CF-Connecting-IP` would be spoofable through `botanica.fly.dev`, so it is left as is.
- Rollback: point the `@` and `www` records back at the old Azure host, while the Azure app still exists (stopped).
- Done by the owner: admin password set (reset email) and signed in on botanicaplants.com.

### Phase 9 — docs and clean-up (done, 2026-12-17)

- `CLAUDE.md` rewritten for the new app; new `README.md` (local setup from a copy of the live data, checks, deploy, layout). `docs/restore.md`: import section generalised, status updated.
- Deleted `legacy/`, `scripts/compare-legacy.ts`, `scripts/import-legacy-db.ts` and `npm run db:import`. Removed their mentions from `vite.config.ts`, `.dockerignore`, `Dockerfile` and `.env.example`.
- Done: `migration` merged into `main` (fast-forward) and deleted, as was the old `sv5` branch; the back end's `SQLite` branch merged into its `main` and deleted; the back-end repo archived on GitHub by the owner.
- Temporary copies of production data made during the move (scratchpad, `.e2e/`, `test-results/`) were deleted. The owner's export in `D:\aa-dev\tp-botanica-data` is kept as an archive.

## Open items

- Delete the Azure app and its resources once happy. Until then it is the rollback (point DNS back at it).
- Unused legacy tables (`Keys`, `Subscribers` — 783 names/addresses, `ResourceItems`, `ResourceIcons`, `PlantStatusEnum`) are carried over unchanged. Decide whether to keep them.
- Two procedures in `docs/restore.md` have not been tried on Botanica: rebuilding after losing the volume, and restoring from a volume snapshot. Rehearsing them needs a temporary second Fly app.
