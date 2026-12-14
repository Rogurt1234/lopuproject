#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
env_file="${1:?Usage: ops/deploy.sh ops/production.env}"
cd "$root"
state_dir="${HOMMIK_STATE_DIR:?Export the same absolute HOMMIK_STATE_DIR used in the Compose env file}"
[[ "$state_dir" == /* && "$state_dir" != / ]] || { echo 'HOMMIK_STATE_DIR must be an absolute dedicated directory' >&2; exit 1; }
mkdir -p -- "$state_dir/proxy"
cp -- "$root/ops/proxy/Caddyfile" "$state_dir/proxy/Caddyfile"
if [[ ! -f "$state_dir/proxy/upstream.caddy" ]]; then cp -- "$root/ops/proxy/runtime/upstream.caddy" "$state_dir/proxy/upstream.caddy"; fi
compose=(docker compose --env-file "$env_file" -f "$root/docker-compose.yml" --profile green)
exec 9> "$root/ops/.deploy.lock"
flock -n 9 || { echo 'Another deployment is running' >&2; exit 1; }
upstream="$state_dir/proxy/upstream.caddy"
active=api
if grep -q 'api_green:3001' "$upstream"; then active=api_green; fi
next=api_green
if [[ "$active" == api_green ]]; then next=api; fi
"${compose[@]}" build "$next"
"${compose[@]}" up -d postgres backup
# Only additive, backward-compatible migrations may be deployed while the old API runs.
"${compose[@]}" run --rm --no-deps "$next" node scripts/database.mjs migrate
"${compose[@]}" up -d --no-deps "$next"
healthy=false
for attempt in {1..120}; do
  if "${compose[@]}" exec -T "$next" node -e "fetch('http://127.0.0.1:3001/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" >/dev/null 2>&1; then healthy=true; break; fi
  sleep 2
done
if [[ "$healthy" != true ]]; then echo 'Candidate API did not become ready; traffic unchanged' >&2; exit 1; fi
previous="$(cat "$upstream")"
printf 'to %s:3001\n' "$next" > "$upstream.tmp"
mv -- "$upstream.tmp" "$upstream"
if ! "${compose[@]}" exec -T proxy caddy reload --config /etc/caddy/runtime/Caddyfile; then
  printf '%s\n' "$previous" > "$upstream.tmp"; mv -- "$upstream.tmp" "$upstream"
  "${compose[@]}" exec -T proxy caddy reload --config /etc/caddy/runtime/Caddyfile
  echo 'Proxy reload failed; previous upstream restored' >&2; exit 1
fi
# Caddy starts new requests on the candidate. Existing streams drain on the old API.
"${compose[@]}" stop -t 65 "$active"
printf 'Active API: %s\n' "$next"
