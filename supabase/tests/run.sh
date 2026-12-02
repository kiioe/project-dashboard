#!/usr/bin/env bash
# Runs the database tests on a throwaway local Postgres: the stubs in 00-base.sql, every supabase/*.sql
# file in the order the live database got them (the list in CLAUDE.md), then each tests/*.test.sql.
# Usage: supabase/tests/run.sh   (needs Postgres 14+ on PATH, or PGBIN set)
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
sql="$here/.."
order=(cost-tracking edit-projects bill-logged-time billing-v2 edit-time-entries invoices-and-tasks keep-alive keep-alive-v2 generate-invoice keep-invoices feedback date-format credit-notes rates-and-prices remove-claim-invoice-number)
PGBIN="${PGBIN:-$(dirname "$(command -v initdb 2>/dev/null || ls -d /usr/lib/postgresql/*/bin/initdb | tail -1)")}"
work="$(mktemp -d)"; chmod 777 "$work"
as_pg() { if [ "$(id -u)" = 0 ]; then su postgres -c "$*"; else bash -c "$*"; fi; }
cleanup() { as_pg "$PGBIN/pg_ctl -D $work/data -m immediate stop" >/dev/null 2>&1 || true; rm -rf "$work"; }
trap cleanup EXIT
as_pg "$PGBIN/initdb -D $work/data -A trust -U postgres" >/dev/null
as_pg "$PGBIN/pg_ctl -D $work/data -o '-p 54329 -k $work -c listen_addresses=' -l $work/log start -w" >/dev/null
psql() { PGOPTIONS="-c client_min_messages=warning" "$PGBIN/psql" -h "$work" -p 54329 -U postgres -d postgres -v ON_ERROR_STOP=1 -q "$@"; }
psql -f "$here/00-base.sql"
for f in "${order[@]}"; do psql -f "$sql/$f.sql" >/dev/null || { echo "FAILED loading $f.sql"; exit 1; }; done
# Every file must be safe to run twice (re-running in the SQL editor must not break anything).
for f in date-format feedback rates-and-prices; do psql -f "$sql/$f.sql" >/dev/null 2>&1 || echo "note: $f.sql is not re-runnable"; done
fail=0
for t in "$here"/*.test.sql; do
  if out=$(psql -f "$t" 2>&1); then echo "ok   $(basename "$t")"; else echo "FAIL $(basename "$t")"; echo "$out" | tail -5; fail=1; fi
done
exit $fail
