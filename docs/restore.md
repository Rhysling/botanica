# Botanica backups and restore

How Botanica's data is backed up, and how to get it back. The app runs on one Fly.io machine (app `botanica`, region `sjc`). The database and plant pictures live on its volume, mounted at `/data`.

> **Status:** written 2026-12-17 from the setup used by Crosserator, where these steps were tried. On Botanica, _Import a database_ loaded the production data on 2026-12-17, and a test restore from the bucket into a temporary file passed SQLite's integrity check. Steps marked _(not yet tried here)_ haven't been run on Botanica yet.

**From Git Bash on Windows,** run `export MSYS_NO_PATHCONV=1` first. Otherwise Git Bash rewrites remote paths such as `/data/IMPORT.db` into Windows paths (`C:/Program Files/Git/data/...`). PowerShell and cmd don't have this problem.

## What is backed up

| What           | Where it lives                     | Backup                                                                                                                                                     | How current                                                                              |
| -------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Database       | `/data/botanica.db`                | Litestream copies it continuously to the Tigris bucket, under the folder named by the `DB_REPLICA_PATH` secret (default `db`)                              | About 1 second behind. On a clean stop, Litestream syncs the last changes first.         |
| Plant pictures | `/data/plantpics` (and `orphans/`) | The app copies each upload to the bucket under `plantpics/` right away, and reconciles the whole folder 2 minutes after start and nightly at 03:15 Pacific | Immediate; a failed copy is retried that night. Files are never deleted from the bucket. |
| Whole volume   | `/data`                            | Fly volume snapshots                                                                                                                                       | Daily, kept 7 days                                                                       |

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

Use this to replace the live database with one prepared elsewhere, for example a copy fixed up on your own computer. (Production was loaded this way at the 2026 move off Azure.) The database must be a Botanica database (`PRAGMA user_version` 1 or later; the app upgrades older schema versions on start).

1. Make a consistent single-file copy of the database to load:
   ```
   node -e "require('better-sqlite3')('data/botanica.db').backup('import.db')"
   ```
2. Upload it under a temporary name, then rename it, so a half-finished upload is never imported:
   ```
   fly ssh sftp put import.db /data/IMPORT.db.part
   fly ssh console -C "mv /data/IMPORT.db.part /data/IMPORT.db"
   ```
   If pictures are needed too: `put` never overwrites, so upload to a new folder and move them over (`mv -n` keeps any file already there):
   ```
   fly ssh sftp put public/plantpics /data/plantpics-upload --recursive
   fly ssh console -C "sh -c 'mv -n /data/plantpics-upload/p*.jpg /data/plantpics/ && rm -r /data/plantpics-upload'"
   ```
3. Set a new backup path, which restarts the machine and imports. The previous database is moved to `/data/pre-import-<time>/`:
   ```
   fly secrets set DB_REPLICA_PATH=db-20270301
   ```
4. If pictures were uploaded, push them to the bucket now rather than waiting for the nightly reconcile:
   ```
   fly ssh console -C "npm run pics:sync"
   ```

## Rebuild after losing the volume

_(Not yet tried here.)_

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
3. Check Pic Audit: _Missing_ should be as it was before.

## Restore from a volume snapshot

Use this as a fallback when the bucket itself is damaged _(not yet tried here)_.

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
