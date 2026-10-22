-- Notifications to members' phones: the phones they are signed in on, the
-- vitals each horse has filled to 100% (told once a day each), and when the
-- owner was told a daily report is ready. Reports filed before this are
-- marked told, so none of them is announced late.

-- CreateEnum
CREATE TYPE "DevicePlatform" AS ENUM ('android', 'ios');

-- CreateEnum
CREATE TYPE "Vital" AS ENUM ('hydration', 'nutrition', 'activity', 'care');

-- AlterTable
ALTER TABLE "daily_reports" ADD COLUMN "notified_at" TIMESTAMPTZ;
UPDATE "daily_reports" SET "notified_at" = "created_at";

-- CreateTable
CREATE TABLE "push_devices" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token" TEXT NOT NULL,
    "platform" "DevicePlatform" NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "push_devices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vital_alerts" (
    "horse_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "vital" "Vital" NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vital_alerts_pkey" PRIMARY KEY ("horse_id","date","vital")
);

-- CreateIndex
CREATE UNIQUE INDEX "push_devices_token_key" ON "push_devices"("token");

-- CreateIndex
CREATE INDEX "push_devices_user_id_idx" ON "push_devices"("user_id");

-- AddForeignKey
ALTER TABLE "push_devices" ADD CONSTRAINT "push_devices_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vital_alerts" ADD CONSTRAINT "vital_alerts_horse_id_fkey" FOREIGN KEY ("horse_id") REFERENCES "horses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
