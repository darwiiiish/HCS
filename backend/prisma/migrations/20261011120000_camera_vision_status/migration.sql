-- What each camera's YOLO pipeline sees right now (the horse's posture,
-- whether a person is in the stall), from its latest heartbeat.

-- AlterTable
ALTER TABLE "cameras" ADD COLUMN     "vision_status" JSONB;
