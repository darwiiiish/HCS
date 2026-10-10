-- Reports remember which stock narrative their words are, so the app can
-- show them in the member's language. Reports already stored keep their
-- English words; they are rebuilt with a key the next time they are built.

-- AlterTable
ALTER TABLE "daily_reports" ADD COLUMN     "narrative" TEXT;
