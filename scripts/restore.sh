#!/usr/bin/env bash
#
# Bring a backup back into an EMPTY database.
#
#   ./supabase/apply.sh "<database-url>"                  # first: make the tables
#   ./scripts/restore.sh "<database-url>" <backup-file>   # then: fill them
#
# It refuses a database that already has parents or children in it, and it is
# all or nothing: if any table comes back short, nothing is changed.
# The full steps are in docs/RUNBOOK.md, "Data lost".
#
set -euo pipefail
die() { echo "$*" >&2; exit 1; }
[ $# -eq 2 ] || die "usage: $0 <database-url> <backup-file>"
DB_URL="$1"; FILE="$2"
case "$DB_URL" in postgres://*|postgresql://*) ;; *) die "The database address must start with postgresql://" ;; esac
[ -r "$FILE" ] || die "Cannot read $FILE"
for tool in psql gpg; do command -v "$tool" >/dev/null || die "$tool is not installed."; done

if [ -z "${PGPASSWORD:-}" ]; then read -rsp "Database password: " PGPASSWORD; echo; fi
export PGPASSWORD
PASS="${LEXIA_BACKUP_PASSPHRASE:-}"
if [ -z "$PASS" ]; then read -rsp "Backup passphrase: " PASS; echo; fi
open() { gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 3 -d "$FILE" 3<<<"$PASS"; }
Q=(psql "$DB_URL" -X -q -t -A -v ON_ERROR_STOP=1)

SUMMARY=$(open 2>/dev/null | tail -1) || die "Could not open the backup. Is the passphrase right?"
case "$SUMMARY" in "-- COMPLETE: "*) ;; *) die "That backup is incomplete." ;; esac

"${Q[@]}" -c "select 1" >/dev/null || die "Could not connect to the database."
[ -n "$("${Q[@]}" -c "select to_regclass('public.students')")" ] \
  || die "This database has no tables yet. Run supabase/apply.sh on it first."
[ "$("${Q[@]}" -c "select (select count(*) from auth.users) + (select count(*) from public.students)")" = 0 ] \
  || die "This database already has people in it. Restoring would replace them, so nothing was done."

echo "Restoring ${SUMMARY#-- COMPLETE: }..."
open | "${Q[@]}" --single-transaction -f - >/dev/null || die "It failed, and nothing was changed."
echo "Done. Every table was counted and is complete."
echo "Parents need to sign in again. Play from the phones carries on by itself."
