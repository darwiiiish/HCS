# Fresh isolated stack: db, redis, api (1 CPU, 1 GB, pool of 5), no published ports.
docker rm -f stress-api stress-db stress-redis >/dev/null 2>&1; docker network create stress >/dev/null 2>&1
docker run -d --name stress-db --network stress -e POSTGRES_USER=hcs -e POSTGRES_PASSWORD=hcs -e POSTGRES_DB=hcs postgres:17-alpine >/dev/null
docker run -d --name stress-redis --network stress redis:7-alpine >/dev/null
for i in $(seq 1 30); do docker exec stress-db pg_isready -U hcs >/dev/null 2>&1 && break; sleep 1; done; sleep 2
DB='postgresql://hcs:hcs@stress-db:5432/hcs?schema=public&connection_limit=5'
docker run --rm --network stress -e DATABASE_URL="$DB" hcs-api-stress npx prisma migrate deploy 2>&1 | grep -E "applied|Error" | tail -1
MSYS_NO_PATHCONV=1 docker run --rm --network stress -e DATABASE_URL="$DB" -e ADMIN_EMAIL=admin@stress.test -e ADMIN_NAME=Admin -e ADMIN_PASSWORD=stress-admin-password hcs-api-stress node dist/cli/create-admin.js 2>&1 | tail -1
MSYS_NO_PATHCONV=1 docker run -d --name stress-api --network stress --cpus=${CPUS:-1} --memory=1g \
  -e DATABASE_URL="$DB" -e REDIS_URL=redis://stress-redis:6379 -e JWT_ACCESS_SECRET=stress-test-secret-that-is-long-enough-0123456789abcdef \
  -e CLUB_TIMEZONE=Africa/Cairo -e CORS_ORIGINS=http://localhost:3001 -e CORS_ALLOW_LOCALHOST=false -e RATE_LIMIT_PER_MINUTE=300 \
  -e TRUST_PROXY=1 -e RECORDINGS_DIR=/tmp/recordings -e SUPPORT_FILES_DIR=/support-files hcs-api-stress >/dev/null
for i in $(seq 1 40); do docker exec stress-api wget -qO- http://127.0.0.1:3000/health >/dev/null 2>&1 && break; sleep 1; done; docker exec stress-api wget -qO- http://127.0.0.1:3000/health; echo
