-- A member deleting their own account from the app no longer erases it:
-- it is kept, deactivated, until an admin restores it or deletes it for
-- good. Three wrong passwords in a row hold deleting back for an hour.

ALTER TABLE "users" ADD COLUMN "deleted_at" TIMESTAMPTZ,
    ADD COLUMN "delete_attempts" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN "delete_locked_until" TIMESTAMPTZ;
