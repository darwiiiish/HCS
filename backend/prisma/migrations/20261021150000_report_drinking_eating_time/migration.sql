-- A day's water and feed as the app shows them: time at the waterer and the
-- feeder, and how many drinks and meals, rather than litres and kilograms.
-- Reports filed before this read 0 until they are rebuilt.
ALTER TABLE "daily_reports"
  ADD COLUMN "drinking_seconds" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "drinks" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "eating_seconds" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "meals" INTEGER NOT NULL DEFAULT 0;
