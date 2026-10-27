-- A horse no longer has a status (stabled, training, turned out, veterinary):
-- the app and the admin website stopped showing and asking for it.
ALTER TABLE "horses" DROP COLUMN "status";

DROP TYPE "HorseStatus";
