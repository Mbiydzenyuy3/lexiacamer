#!/usr/bin/env bash
# Rebuild a throwaway Postgres and run every database suite from scratch.
#
#   ./supabase/tests/run.sh                 # starts its own Docker container
#   LEXIA_TEST_DB=postgresql://... run.sh   # uses a database you started (CI)
#
# DESTRUCTIVE: it drops the public and auth schemas. The database must be named
# "lexia" on this machine, so it can never be pointed at the real project.
set -euo pipefail
cd "$(dirname "$0")/../.."

if [ -z "${LEXIA_TEST_DB:-}" ]; then
  CONTAINER=lexia-rls-test
  PORT=55432
  LEXIA_TEST_DB="postgresql://postgres:test@localhost:$PORT/lexia"
  if ! docker ps --format '{{.Names}}' | grep -qx "$CONTAINER"; then
    docker run -d --rm --name "$CONTAINER" \
      -e POSTGRES_PASSWORD=test -e POSTGRES_DB=lexia -p $PORT:5432 \
      postgres:16-alpine >/dev/null
  fi
fi

if ! [[ "$LEXIA_TEST_DB" =~ ^postgres(ql)?://([^@/]*@)?(localhost|127\.0\.0\.1)(:[0-9]+)?/lexia$ ]]; then
  echo "Refusing: tests only run against a local database named lexia." >&2
  exit 1
fi
PSQL="psql $LEXIA_TEST_DB -v ON_ERROR_STOP=1"

# pg_isready goes true during init, then the server restarts: so poll with a
# real query instead, or the first psql of the run dies on a closed connection.
for _ in $(seq 1 60); do
  if $PSQL -c 'select 1' >/dev/null 2>&1; then break; fi
  sleep 0.5
done

$PSQL -q -c 'drop schema if exists public cascade; drop schema if exists auth cascade; create schema public;'
$PSQL -q -f supabase/tests/00_local_shim.sql
for f in supabase/migrations/*.sql; do $PSQL -q -f "$f"; done
$PSQL -q -f supabase/tests/01_grants.sql
[ "${1:-}" = "--schema-only" ] && exit 0
for f in supabase/tests/*_test.sql; do $PSQL -q -f "$f" >/dev/null; done
$PSQL -f supabase/tests/99_summary.sql
