-- The YOLO pipeline learns where each camera's feeder and waterer are
-- (cameras.zones), and reports when the horse is out of its stall ("away").

-- AlterEnum
ALTER TYPE "EventKind" ADD VALUE 'away';

-- AlterTable
ALTER TABLE "cameras" ADD COLUMN     "zones" JSONB NOT NULL DEFAULT '[]';
