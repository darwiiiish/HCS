-- The YOLO key itself, sealed, so the vision pipeline can read it back.
ALTER TABLE "cameras" ADD COLUMN "key_sealed" TEXT;
