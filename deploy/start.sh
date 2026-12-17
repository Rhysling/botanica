#!/bin/sh
# Entry point for the Fly machine (see the Dockerfile). Sets up the database, then runs the
# app under Litestream, which replicates the database while the app runs and makes a final
# sync when the machine stops. See docs/restore.md.
set -eu

DATA=${DATA_DIR:-/data}
DB=$DATA/botanica.db
REPLICA_PATH=${DB_REPLICA_PATH:-db}
# The backup path this volume's database was last replicated to.
LAST_PATH_FILE=$DATA/.replica-path
LAST_PATH=$(cat "$LAST_PATH_FILE" 2>/dev/null || true)

mkdir -p "$DATA/plantpics"

replica_url() {
	echo "s3://${BUCKET_NAME}/$1?endpoint=fly.storage.tigris.dev&region=auto"
}

# Moves the current database (and Litestream's local state) to a dated folder.
move_aside() {
	aside=$DATA/pre-$1-$(date -u +%Y%m%dT%H%M%SZ)
	mkdir -p "$aside"
	for f in "$DB" "$DB-wal" "$DB-shm" "$DATA/.botanica.db-litestream"; do
		if [ -e "$f" ]; then mv "$f" "$aside/"; fi
	done
	echo "Moved the previous database to $aside"
}

# Replacing the database starts a new backup history, in a new DB_REPLICA_PATH.
require_new_path() {
	if [ -n "$LAST_PATH" ] && [ "$LAST_PATH" = "$REPLICA_PATH" ]; then
		echo "Before $1, set a new backup path: fly secrets set DB_REPLICA_PATH=db-YYYYMMDD" >&2
		exit 1
	fi
}

# An import (test data now, production data at cutover): upload the database as
# $DATA/IMPORT.db, then set a new DB_REPLICA_PATH, which restarts the machine.
if [ -f "$DATA/IMPORT.db" ]; then
	require_new_path "importing"
	move_aside import
	mv "$DATA/IMPORT.db" "$DB"
	echo "Imported $DB"
fi

# A deliberate restore, of the latest backup or as of a time: `echo [timestamp] > RESTORE`,
# then set a new DB_REPLICA_PATH. Restores from the path the database was replicating to.
if [ -f "$DATA/RESTORE" ]; then
	require_new_path "restoring"
	if [ -z "$LAST_PATH" ]; then
		echo "Nothing to restore from: $LAST_PATH_FILE is missing." >&2
		exit 1
	fi
	timestamp=$(tr -d '[:space:]' < "$DATA/RESTORE")
	move_aside restore
	if [ -n "$timestamp" ]; then
		litestream restore -timestamp "$timestamp" -o "$DB" "$(replica_url "$LAST_PATH")"
	else
		litestream restore -o "$DB" "$(replica_url "$LAST_PATH")"
	fi
	rm "$DATA/RESTORE"
	echo "Restored $DB from $LAST_PATH${timestamp:+ as of $timestamp}"
fi

# A new or empty volume gets the latest backup from the current path. Does nothing if the
# database exists, or if there is no backup yet (the first deploy).
litestream restore -if-db-not-exists -if-replica-exists "$DB"

echo "$REPLICA_PATH" > "$LAST_PATH_FILE"
exec litestream replicate -exec "node build"
