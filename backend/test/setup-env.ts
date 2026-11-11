// The e2e tests run against their own database, wiped between suites.
// Create it once with:
//   docker compose exec db psql -U hcs -c "CREATE DATABASE hcs_test;"
//   DATABASE_URL=<TEST_DATABASE_URL> npx prisma migrate deploy
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://hcs:hcs@localhost:5432/hcs_test?schema=public';
process.env.JWT_ACCESS_SECRET = 'test-secret';
process.env.CLUB_TIMEZONE = 'UTC';
process.env.INGEST_MIN_CONFIDENCE = '0.5';
process.env.CORS_ORIGINS = 'http://localhost:3001';
process.env.MEDIA_SECRET = 'test-media-secret';
process.env.VISION_TOKEN = 'test-vision-token-0123456789';
process.env.RECORDINGS_DIR = require('node:path').join(require('node:os').tmpdir(), 'hcs-recordings-test');
process.env.SUPPORT_FILES_DIR = require('node:path').join(require('node:os').tmpdir(), 'hcs-support-files-test');
