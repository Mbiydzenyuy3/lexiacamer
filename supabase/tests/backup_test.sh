#!/usr/bin/env bash
# A backup nobody has restored is a guess. Saves a full database, wipes it,
# brings it back, and compares every row. Local test database only.
set -euo pipefail
cd "$(dirname "$0")/../.."
URL="${LEXIA_TEST_DB:?set LEXIA_TEST_DB to the local test database}"
[[ "$URL" =~ @?(localhost|127\.0\.0\.1)(:[0-9]+)?/lexia$ ]] || { echo "local database named lexia only" >&2; exit 1; }
export LEXIA_DB_URL="$URL" LEXIA_BACKUP_PASSPHRASE='correct horse battery' PGPASSWORD="${PGPASSWORD:-unused}"
LEXIA_BACKUP_DIR=$(mktemp -d); export LEXIA_BACKUP_DIR
trap 'rm -rf "$LEXIA_BACKUP_DIR"' EXIT
Q=(psql "$URL" -X -q -t -A -v ON_ERROR_STOP=1)
ok() { echo "  ok   $1"; }
bad() { echo "  FAIL $1" >&2; exit 1; }
refuses() { local why=$1; shift; if "$@" >/tmp/backup_test.out 2>&1; then bad "$why"; fi; ok "$why"; }
# One fingerprint for every row of every table that is meant to survive.
fingerprint() {
  for t in $("${Q[@]}" -c "select format('%I.%I', schemaname, tablename) from pg_tables where (schemaname = 'public' and tablename not in ('rate_limits','rate_limit_key','schema_migrations')) or (schemaname, tablename) = ('auth','users') order by 1"); do
    echo "$t $("${Q[@]}" -c "select count(*) || ' ' || coalesce(md5(string_agg(h, '' order by h)), '-') from (select md5(x::text) h from $t x) s")"
  done
}
newest() { ls -1t "$LEXIA_BACKUP_DIR"/*.gpg | head -1; }

./supabase/tests/run.sh >/dev/null 2>&1          # leaves rows in most tables
"${Q[@]}" -f supabase/tests/backup_seed.sql
before=$(fingerprint)
./scripts/backup.sh >/tmp/backup_test.out || { cat /tmp/backup_test.out; bad "saves"; }
file=$(newest); ok "saves: $(grep Saved /tmp/backup_test.out)"
if grep -aq "Ngwa" "$file"; then bad "a child's name can be read in the file"; fi; ok "no name can be read without the passphrase"
[ "$(stat -c %a "$file")" = 600 ] && ok "only this user can open the file" || bad "file permissions"

refuses "refuses a database with people in it" ./scripts/restore.sh "$URL" "$file"
[ "$before" = "$(fingerprint)" ] && ok "and leaves it untouched" || bad "it was changed"

./supabase/tests/run.sh --schema-only >/dev/null 2>&1      # the disaster
LEXIA_BACKUP_PASSPHRASE='not the right one' refuses "refuses a wrong passphrase" ./scripts/restore.sh "$URL" "$file"
head -c $(( $(stat -c %s "$file") / 2 )) "$file" >"$LEXIA_BACKUP_DIR/cut"
refuses "refuses a damaged file" ./scripts/restore.sh "$URL" "$LEXIA_BACKUP_DIR/cut"
[ "$("${Q[@]}" -c 'select count(*) from students')" = 0 ] && ok "and restores nothing from it" || bad "partial restore"

./scripts/restore.sh "$URL" "$file" >/tmp/backup_test.out 2>&1 || { cat /tmp/backup_test.out; bad "restores"; }
after=$(fingerprint)
[ "$before" = "$after" ] && ok "every row of every table is back" || { diff <(echo "$before") <(echo "$after"); bad "rows differ"; }
"${Q[@]}" -f supabase/tests/backup_after.sql && ok "the restored database works: play syncs, families stay apart"

for _ in 1 2 3 4 5 6; do sleep 1; ./scripts/backup.sh >/tmp/backup_test.out; done
[ "$(ls "$LEXIA_BACKUP_DIR"/*.gpg | wc -l)" = 5 ] && ok "keeps the newest five" || bad "kept $(ls "$LEXIA_BACKUP_DIR"/*.gpg | wc -l)"
./supabase/tests/run.sh --schema-only >/dev/null 2>&1      # an emptied database must not push good copies out
sleep 1; ./scripts/backup.sh >/tmp/backup_test.out
grep -q WARNING /tmp/backup_test.out && [ "$(ls "$LEXIA_BACKUP_DIR"/*.gpg | wc -l)" = 6 ] && ok "warns when data has vanished, and keeps the old copies" || bad "lost good copies"
LEXIA_BACKUP_DIR="$PWD/scripts" refuses "refuses to write inside a git folder" ./scripts/backup.sh
echo "BACKUP TESTS PASSED"
