#!/usr/bin/env bash
# Bring up the local Rocket.Chat lab on MongoDB 8: mongo first, replica set PRIMARY, THEN the app.
set -uo pipefail
cd "$(dirname "$0")/../lab" || exit 1

sed -i '' 's|image: mongo:7|image: mongo:8|' docker-compose.yml || true

echo "== stopping stack"
docker compose -p rchatlab8 down --remove-orphans >/dev/null 2>&1
docker volume rm rchatlab8_mongo-data >/dev/null 2>&1 || true

echo "== starting mongo only"
docker compose -p rchatlab8 up -d mongo
for i in $(seq 1 40); do
  if docker exec rchat-lab-mongo mongosh --quiet --eval 'db.adminCommand({ping:1}).ok' >/dev/null 2>&1; then
    echo "mongo ready (${i})"
    break
  fi
  sleep 5
done

echo "== initiating replica set"
docker exec rchat-lab-mongo mongosh --quiet --eval 'try { rs.status().ok } catch(e) { rs.initiate({_id:"rs0",members:[{_id:0,host:"mongo:27017"}]}) }'

echo "== waiting for PRIMARY"
for i in $(seq 1 30); do
  st=$(docker exec rchat-lab-mongo mongosh --quiet --eval 'try { rs.isMaster().ismaster } catch(e) { false }' 2>/dev/null | tr -d '\r')
  if [ "$st" = "true" ]; then echo "primary after ${i}"; break; fi
  sleep 2
done

echo "== starting the app"
docker compose -p rchatlab8 up -d rocketchat
for i in $(seq 1 90); do
  if curl -s -m 3 http://localhost:3300/api/info >/dev/null 2>&1; then
    echo "app up (${i})"
    break
  fi
  sleep 5
done

echo "== relaxing lab settings"
python3 - <<'PY'
import time, requests
d = None
for _ in range(30):
    try:
        r = requests.post('http://localhost:3300/api/v1/login',
                          json={'user': 'otto-admin', 'password': 'lab-pass-otto-9'}, timeout=10)
        if r.status_code == 200:
            d = r.json()['data']
            break
    except Exception:
        pass
    time.sleep(4)
if not d:
    raise SystemExit('admin login failed')
h = {'X-Auth-Token': d['authToken'], 'X-User-Id': d['userId'], 'Content-Type': 'application/json'}
for k in ['Accounts_TwoFactorAuthentication_Enabled',
          'Accounts_TwoFactorAuthentication_By_Email_Enabled',
          'Accounts_TwoFactorAuthentication_By_Email_Auto_Opt_In',
          'Accounts_TwoFactorAuthentication_By_TOTP_Enabled']:
    requests.post(f'http://localhost:3300/api/v1/settings/{k}', headers=h, json={'value': False}, timeout=10)
requests.post('http://localhost:3300/api/v1/settings/API_Enable_Rate_Limiter_Limit_Calls_Default',
              headers=h, json={'value': 1500}, timeout=10)
print('settings ok')
PY

echo "== seeding"
python3 -W ignore seed.py
echo "== done"
