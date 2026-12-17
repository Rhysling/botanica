# Botanica backups and restore

How Botanica's data is backed up, and how to get it back. The app runs on one Fly.io machine (app `botanica`, region `sjc`). The database and plant pictures live on its volume, mounted at `/data`.

> **Status:** written 2026-12-17 from the setup used by Crosserator, where these steps were tried. Steps marked *(not yet tried here)* haven't been run on Botanica yet.

**From Git Bash on Windows,** run `export MSYS_NO_PATHCONV=1` first. Otherwise Git Bash rewrites remote paths such as `/data/IMPORT.db` into Windows paths (`C:/Program Files/Git/data/...`). PowerShell and cmd don't have this problem.

## What is backed up

| What | Where it lives | Backup | How current |
|---|---|---|---|
| Database | `/data/botanica.db` | Litestream copies it continuously to the Tigris bucket, under the folder named by the `DB_REPLICA_PATH` secret (default `db`) | About 1 second behind. On a clean stop, Litestream syncs the last changes first. |
| Plant pictures | `/data/plantpics` (and `orphans/`) | The app copies each upload to the bucket under `plantpics/` right away, and reconciles the whole folder 2 minutes after start and nightly at 03:15 Pacific | Immediate; a failed copy is retried that night. Files are never deleted from the bucket. |
| Whole volume | `/data` | Fly volume snapshots | Daily, kept 7 days |

The bucket's name and keys are Fly secrets set by `fly storage create`: `BUCKET_NAME`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3` and `AWS_REGION`. Run `fly secrets list` to see the names.

## Checking that backups are working

- **Pictures:** `fly logs` shows `Picture backup: N copied to s3://...` after each start and each night, or the errors. For a full report: `fly ssh console -C "npm run pics:sync -- --dry-run"` (it should say `0 copied`).
- **Database:** `fly logs` shows Litestream's replication messages. To confirm a backup can actually be restored, run a dry run on the machine:
  ```
  fly ssh console -C "litestream restore -dry-run -o /tmp/check.db /data/botanica.db"
  ```
- **Snapshots:** `fly volumes list`, then `fly volumes snapshots list <volume-id>`.

## Restore the database (keeping the current pictures)

Use this when records were lost or damaged. You can restore the latest backup or the database as it was at a given time. The restored database starts a new backup history in a new folder of the bucket (the `DB_REPLICA_PATH` secret, e.g. `db-20270301`); the old history stays in the bucket.

1. Choose the time, in UTC, e.g. `2027-03-01T18:30:00Z`, or leave it out for the latest backup. Judge times by the server's clock: `fly ssh console -C date`.
2. Leave the restore instruction on the volume:
   ```
   fly ssh console -C "sh -c 'echo 2027-03-01T18:30:00Z > /data/RESTORE'"
   ```
   For the latest backup, write an empty file instead: `sh -c ': > /data/RESTORE'`.
3. Set a new backup path. This restarts the machine:
   ```
   fly secrets set DB_REPLICA_PATH=db-20270301
   ```
   On start, `deploy/start.sh` moves the current database files to `/data/pre-restore-<time>/`, restores from the path recorded in `/data/.replica-path`, deletes `/data/RESTORE`, and starts the app replicating to the new path.
4. Check the app. `fly logs` shows `Restored /data/botanica.db from ...`.
5. When satisfied, delete the old copy: `fly ssh console -C "rm -r /data/pre-restore-<time>"`.

If you skip step 3, the machine won't start and `fly logs` asks for a new `DB_REPLICA_PATH`.

Pictures uploaded after the restore point are no longer listed on their plants; their files remain and Pic Audit shows them as orphans.

## Import a database

Use this to load test data onto the site now, and the production data at cutover.

1. Make the database to import. At cutover: download the old production `.db` by FTP, then build Botanica's database from it:
   ```
   npm run db:import -- <old-production.db> --pics <downloaded plantpics folder>
   ```
   This writes `data/botanica.db` (see `scripts/import-legacy-db.ts`). Then make a consistent single-file copy:
   ```
   node -e "require('better-sqlite3')('data/botanica.db').backup('import.db')"
   ```
2. Upload it, and the pictures if the volume has none yet:
   ```
   fly ssh sftp put import.db /data/IMPORT.db
   fly ssh sftp put public/plantpics /data/plantpics-upload --recursive
   fly ssh console -C "sh -c 'mv -n /data/plantpics-upload/p*.jpg /data/plantpics/ && rm -r /data/plantpics-upload'"
   ```
   `put` never overwrites, so pictures go to a new folder and are moved over. (`mv -n` keeps any file already there.)
3. Set a new backup path, which restarts the machine and imports:
   ```
   fly secrets set DB_REPLICA_PATH=db-20270301
   ```
4. Push the pictures to the bucket now rather than waiting for the reconcile:
   ```
   fly ssh console -C "npm run pics:sync"
   ```
5. Imported users have no password. Admins set theirs with "Set or reset password" on the sign-in page (emailed link), or:
   ```
   fly ssh console -C "npm run set-password -- someone@polson.com"
   ```

## Rebuild after losing the volume

*(Not yet tried here.)*

1. Create a new volume named `data` in `sjc` and deploy:
   ```
   fly volumes create data --region sjc --size 3 --snapshot-retention 7
   fly deploy --ha=false
   ```
   On first start, `deploy/start.sh` finds no database and restores the latest backup from the current `DB_REPLICA_PATH`.
2. Copy the pictures back from the bucket:
   ```
   fly ssh console -C "npm run pics:sync -- --restore"
   ```
3. Check Pic Audit: *Missing* should be as it was before.

## Restore from a volume snapshot

Use this as a fallback when the bucket itself is damaged *(not yet tried here)*.

1. `fly volumes list`, then `fly volumes snapshots list <volume-id>`. Pick a snapshot.
2. Create a volume from it: `fly volumes create data --snapshot-id <snapshot-id> --region sjc --size 3`.
3. Set a new backup path first, so the snapshot's database starts a new history: `fly secrets set DB_REPLICA_PATH=db-<date>`.
4. Stop the machine, then move the app onto the new volume:
   ```
   fly machine clone <machine-id> --attach-volume <new-volume-id>:/data
   ```
   Destroy the old machine afterwards (`fly machine destroy <old-machine-id>`). There must be exactly one machine.
5. Once running, `fly ssh console -C "npm run pics:sync"` pushes any pictures the bucket lacks.

## Locally

`npm run pics:sync` reads the same variables from `.env`. With `BACKUP_DIR=<folder>` instead of `BUCKET_NAME`, it uses a folder in place of the bucket. Without either, the running app does no picture backups (normal for development).
