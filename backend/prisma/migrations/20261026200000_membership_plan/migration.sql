-- Each member is on a plan an admin sets: the Caring Plan to begin with, or
-- the Diagnosing Plan.

-- CreateEnum
CREATE TYPE "MembershipPlan" AS ENUM ('caring', 'diagnosing');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "plan" "MembershipPlan" NOT NULL DEFAULT 'caring';
