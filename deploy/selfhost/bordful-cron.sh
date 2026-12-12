#!/bin/bash
# Calls /api/cron/<name> inside the Bordful container. CRON_SECRET comes from the
# container environment (set in Dokploy) at run time; nothing secret is stored on disk.
# Usage: bordful-cron.sh bordfeed|expire|alerts
set -euo pipefail
NAME=${1:?cron name}
case "$NAME" in bordfeed | expire | alerts) ;; *) echo "unknown cron $NAME" >&2; exit 2 ;; esac
C=$(docker ps -q -f name=bordful-web | head -1)
[ -n "$C" ] || { echo "bordful-web container not running" >&2; exit 1; }
docker exec -e CRON_NAME="$NAME" "$C" node -e '
fetch("http://127.0.0.1:3000/api/cron/" + process.env.CRON_NAME, {headers: {Authorization: "Bearer " + process.env.CRON_SECRET}, signal: AbortSignal.timeout(280000)})
 .then(async r => { console.log(process.env.CRON_NAME + " http=" + r.status, (await r.text()).slice(0, 300)); process.exit(r.ok ? 0 : 1); })
 .catch(e => { console.error(String(e)); process.exit(1); })'
