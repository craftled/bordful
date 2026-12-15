#!/usr/bin/env bash
# Keep Next's cache, build output, and all writes outside the checkout.
set -euo pipefail
umask 077
export BENCH_JOBS="${BENCH_JOBS:-10000}"
duration="${BENCH_SECONDS:-10}"
workers="${BENCH_READERS:-8}"
for setting in "$BENCH_JOBS" "$duration" "$workers"; do
  [[ "$setting" =~ ^[1-9][0-9]{0,8}$ ]] || { echo "Expected positive integer settings" >&2; exit 1; }
done
(( BENCH_JOBS >= 10000 && BENCH_JOBS <= 10000000 && duration <= 600 && workers <= 64 )) ||
  { echo "Use 10000–10000000 jobs, 1–600 seconds and 1–64 readers" >&2; exit 1; }
for tool in initdb pg_ctl psql createdb openssl bun node; do
  command -v "$tool" >/dev/null || { echo "Missing $tool on PATH" >&2; exit 1; }
done
root=$(mktemp -d)
cleanup() {
  if [[ -n "${server:-}" ]]; then kill "$server" 2>/dev/null || true; fi
  if [[ -f "$root/pg/postmaster.pid" ]]; then
    pg_ctl -D "$root/pg" stop -m fast || return
  fi
  rm -rf "$root"
}
trap cleanup EXIT
mkdir "$root/app"
cp -R src scripts docs public package.json bun.lock tsconfig.json next.config.ts bordful.config.ts postcss.config.mjs "$root/app"
cd "$root/app"
bun install --frozen-lockfile
free_port() {
  node -e 'const s=require("node:net").createServer().listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close()})'
}
dbport=$(free_port)
openssl rand -hex 24 >"$root/pass"
initdb -D "$root/pg" -U postgres --encoding=UTF8 --auth-host=scram-sha-256 --auth-local=trust --pwfile="$root/pass" >/dev/null
# Disposable database only. Never change system-wide PostgreSQL settings.
pg_ctl -D "$root/pg" -l "$root/pg.log" -o "-h 127.0.0.1 -p $dbport -k $root -c jit=off -c maintenance_work_mem=512MB -c fsync=off -c full_page_writes=off -c wal_level=minimal -c max_wal_senders=0" start
createdb -h "$root" -p "$dbport" -U postgres bordful_bench
port=$(free_port)
export NEXT_PUBLIC_SERVER_URL="http://127.0.0.1:$port"
export NEXT_TELEMETRY_DISABLED=1 BORDFUL_MARKETING=false BORDFUL_SEED_SAMPLES=false BORDFUL_DOCS_UPDATED='{}'
export PAYLOAD_SECRET="$(openssl rand -hex 32)" CRON_SECRET="$(openssl rand -hex 32)"
unset DATABASE_URL DATABASE_URL_TEST SENTRY_DSN NEXT_PUBLIC_SENTRY_DSN SENTRY_AUTH_TOKEN
bun run build
export DATABASE_URL="postgres://postgres:$(cat "$root/pass")@127.0.0.1:$dbport/bordful_bench"
bun run payload migrate
psql "$DATABASE_URL" -X -v n="$BENCH_JOBS" -f scripts/bench/seed.sql
export NODE_ENV=production
node --import tsx scripts/bench/import.mjs
node node_modules/next/dist/bin/next start -H 127.0.0.1 -p "$port" &
server=$!
for phase in board specialty browse mixed; do
  node scripts/bench/read.mjs "$NEXT_PUBLIC_SERVER_URL" "$phase" "$duration" "$workers"
done
