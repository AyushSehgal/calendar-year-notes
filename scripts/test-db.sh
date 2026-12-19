#!/usr/bin/env bash
# Runs the migration and the access-rule checks against a throwaway database.
# Needs a local Postgres you can reach with psql, e.g.:
#   PGURL=postgres://postgres@localhost:5432/postgres ./scripts/test-db.sh
set -euo pipefail
cd "$(dirname "$0")/.."
PGURL="${PGURL:-postgres://postgres@localhost:5432/postgres}"
DB=year_pages_test
psql "$PGURL" -q -c "drop database if exists $DB" -c "create database $DB"
TEST_URL="${PGURL%/*}/$DB"
psql "$TEST_URL" -q -v ON_ERROR_STOP=1 -f supabase/tests/stub_auth.sql
for f in supabase/migrations/*.sql; do psql "$TEST_URL" -q -v ON_ERROR_STOP=1 -f "$f"; done
psql "$TEST_URL" -q -t -v ON_ERROR_STOP=1 -f supabase/tests/rls_test.sql 2>&1 | grep -E 'ok |FAILED|ERROR' | sed 's/^psql:[^ ]* //'
psql "$PGURL" -q -c "drop database $DB"
