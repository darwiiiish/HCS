-- Cameras take over the YOLO keys: each camera has at most one key, for the
-- pipeline that watches it, and the separate vision_sources table goes.

-- AlterTable
ALTER TABLE "cameras" ADD COLUMN     "key_hash" TEXT,
ADD COLUMN     "key_prefix" TEXT,
ADD COLUMN     "last_seen_at" TIMESTAMPTZ;

-- Carry over the newest active key bound to each camera. Keys that named no
-- camera have no camera to move to; their pipelines need a camera's key.
UPDATE "cameras" AS c
SET "key_hash" = v."key_hash",
    "key_prefix" = v."key_prefix",
    "last_seen_at" = v."last_seen_at"
FROM (
  SELECT DISTINCT ON ("camera_id") "camera_id", "key_hash", "key_prefix", "last_seen_at"
  FROM "vision_sources"
  WHERE "camera_id" IS NOT NULL AND "is_active"
  ORDER BY "camera_id", "created_at" DESC
) AS v
WHERE v."camera_id" = c."id";

-- DropForeignKey
ALTER TABLE "vision_sources" DROP CONSTRAINT "vision_sources_camera_id_fkey";

-- DropTable
DROP TABLE "vision_sources";

-- CreateIndex
CREATE UNIQUE INDEX "cameras_key_hash_key" ON "cameras"("key_hash");
