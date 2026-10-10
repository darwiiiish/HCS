-- Members use the app in the languages an admin allows them, English for
-- everyone to begin with, and pick one of those in the app.

-- CreateEnum
CREATE TYPE "Language" AS ENUM ('en', 'ar', 'he');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "language" "Language" NOT NULL DEFAULT 'en',
ADD COLUMN     "languages" "Language"[] DEFAULT ARRAY['en']::"Language"[];
