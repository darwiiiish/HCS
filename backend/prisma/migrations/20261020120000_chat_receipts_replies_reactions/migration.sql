-- Support chats: delivered and seen ticks, replies to a message, reactions.
ALTER TABLE "conversations"
  ADD COLUMN "admin_delivered_at" TIMESTAMPTZ,
  ADD COLUMN "admin_read_at" TIMESTAMPTZ,
  ADD COLUMN "member_read_at" TIMESTAMPTZ;

ALTER TABLE "messages"
  ADD COLUMN "reply_to_id" UUID,
  ADD COLUMN "member_reaction" TEXT,
  ADD COLUMN "support_reaction" TEXT;

ALTER TABLE "messages"
  ADD CONSTRAINT "messages_reply_to_id_fkey" FOREIGN KEY ("reply_to_id")
  REFERENCES "messages"("id") ON DELETE SET NULL ON UPDATE CASCADE;
