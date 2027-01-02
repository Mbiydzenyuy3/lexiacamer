#!/usr/bin/env bash
#
# Save an encrypted copy of the whole database on this computer.
#
#   ./scripts/backup.sh
#
# Asks for the database password and a backup passphrase, and writes one file
# to ~/lexia-backups. Run it once a week: the free Supabase plan keeps no
# backups of its own. To bring a copy back: scripts/restore.sh.
#
# THE FILE HOLDS CHILDREN'S DATA. It is encrypted before it touches the disk,
# and this refuses to write it inside a git folder. Lose the passphrase and
# nobody can open it, so keep that somewhere other than this computer.
#
# Uses psql, not pg_dump: pg_dump refuses a server newer than itself. The
# tables themselves come from supabase/migrations, so only rows are saved.
#
# Options, as environment variables:
#   LEXIA_DB_URL       another database (no password in it, please)
#   LEXIA_BACKUP_DIR   another folder
#   PGPASSWORD, LEXIA_BACKUP_PASSPHRASE   skip the questions
#
set -euo pipefail
umask 077

# Not a secret: the project id is already public in vercel.json.
DB_URL="${LEXIA_DB_URL:-postgresql://postgres.adjqczmicaqziuetwtfc@aws-1-eu-west-1.pooler.supabase.com:5432/postgres}"
DIR="${LEXIA_BACKUP_DIR:-$HOME/lexia-backups}"
KEEP=5

die() { echo "$*" >&2; exit 1; }
for tool in psql gpg; do
  command -v "$tool" >/dev/null || die "$tool is not installed. Run: sudo apt install postgresql-client gnupg"
done
mkdir -p "$DIR"; chmod 700 "$DIR"
if git -C "$DIR" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  die "$DIR is inside a git folder, so children's data could end up on GitHub. Choose another."
fi

if [ -z "${PGPASSWORD:-}" ]; then
  read -rsp "Database password: " PGPASSWORD; echo
fi
export PGPASSWORD
Q=(psql "$DB_URL" -X -q -t -A -v ON_ERROR_STOP=1)
if ! probe=$("${Q[@]}" -c 'select 1' 2>&1); then
  case "$probe" in
    *"password authentication failed"*|*SASL*) die "That password was not accepted. Nothing was saved. (Supabase -> Settings -> Database to reset it.)" ;;
    *) die "Could not reach the database. Nothing was saved.
If the free project was paused, restore it in the Supabase dashboard first.
$probe" ;;
  esac
fi

PASS="${LEXIA_BACKUP_PASSPHRASE:-}"
if [ -z "$PASS" ]; then
  echo "Backup passphrase: use the same one every week, 12 characters or more."
  read -rsp "Backup passphrase: " PASS; echo
  read -rsp "Same again: " again; echo
  [ "$PASS" = "$again" ] || die "Those two are different. Nothing was saved."
fi
[ "${#PASS}" -ge 12 ] || die "The passphrase needs at least 12 characters. Nothing was saved."

# Every table of ours, and the parents' sign-in accounts. Left out: the rate
# limits (minutes old, and a secret), and the migration list (restoring runs
# the migrations). Generated columns cannot be written back, so they are skipped.
TABLES=$("${Q[@]}" -F '|' -c "
  select format('%I.%I', n.nspname, c.relname),
         string_agg(quote_ident(a.attname), ', ' order by a.attnum)
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    join pg_attribute a on a.attrelid = c.oid and a.attnum > 0
                       and not a.attisdropped and a.attgenerated = ''
   where c.relkind = 'r'
     and ((n.nspname = 'public' and c.relname not in ('rate_limits', 'rate_limit_key', 'schema_migrations'))
       or (n.nspname = 'auth' and c.relname in ('users', 'identities')))
   group by n.nspname, c.relname
   order by n.nspname, c.relname")
case "$TABLES" in *public.students*) ;; *) die "This does not look like the LexiaCamer database. Nothing was saved." ;; esac

# One snapshot for everything, so a child is never saved without their parent.
# row_security off: an error, rather than quietly saving only some rows.
plan() {
  echo "begin isolation level repeatable read read only;"
  echo "set local row_security = off; set local statement_timeout = 0;"
  echo "\\echo '-- LexiaCamer backup. Restore with scripts/restore.sh.'"
  echo "\\echo 'set local session_replication_role = replica;'"
  local names; names=$(echo "$TABLES" | cut -d'|' -f1 | grep '^public\.' | paste -sd, -)
  echo "\\echo 'truncate $names;'"
  while IFS='|' read -r table columns; do
    echo "\\echo 'copy $table ($columns) from stdin;'"
    echo "copy $table ($columns) to stdout;"
    echo "\\echo '\\\\.'"
  done <<<"$TABLES"
  # The restore counts every table again and undoes itself if one is short.
  while IFS='|' read -r table _; do
    echo "select format('do \$check\$ begin if (select count(*) from $table) <> %s then raise exception ''$table is incomplete''; end if; end \$check\$;', count(*)) from $table;"
  done <<<"$TABLES"
  echo "select format('-- COMPLETE: %s children, %s parents, %s activities', (select count(*) from public.students), (select count(*) from auth.users), (select count(*) from public.activity_events));"
  echo "commit;"
}

LAST=$(ls -1t "$DIR"/lexia-*.sql.gpg 2>/dev/null | head -1 || true)
FILE="$DIR/lexia-$(date +%Y-%m-%d-%H%M%S).sql.gpg"
trap 'rm -f "$FILE.part"' EXIT
echo "Saving..."
plan | "${Q[@]}" -f - \
  | gpg --batch --quiet --yes --pinentry-mode loopback --passphrase-fd 3 \
        --symmetric --cipher-algo AES256 -o "$FILE.part" 3<<<"$PASS" \
  || die "The copy failed. Nothing was saved."

# Open it again before trusting it.
SUMMARY=$(gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 3 -d "$FILE.part" 3<<<"$PASS" | tail -1)
case "$SUMMARY" in "-- COMPLETE: "*) ;; *) die "The copy is incomplete. Nothing was saved." ;; esac
mv "$FILE.part" "$FILE"

echo "Saved and checked: ${SUMMARY#-- COMPLETE: }"
echo "  $FILE"

# Old copies still hold children whose parents have since deleted them, so they
# must not be kept for ever. But never throw a good copy away for a poor one.
size() { wc -c <"$1"; }
if [ -n "$LAST" ] && [ $(( $(size "$FILE") * 2 )) -lt "$(size "$LAST")" ]; then
  echo
  echo "WARNING: this copy is less than half the size of the last one. Data may be missing"
  echo "from the database. No old copies were removed. Look into it before next week."
else
  ls -1t "$DIR"/lexia-*.sql.gpg | tail -n +$((KEEP + 1)) | while IFS= read -r old; do
    rm -f -- "$old"; echo "  removed an old copy: $(basename "$old")"
  done
fi
echo "Now put a second copy on a USB stick: this one is lost if the computer is."
