-- CreateEnum
CREATE TYPE "Role" AS ENUM ('admin', 'member');

-- CreateEnum
CREATE TYPE "CoatPreset" AS ENUM ('black', 'chestnut', 'pinto', 'dapple_grey', 'grey', 'bay');

-- CreateEnum
CREATE TYPE "HorseStatus" AS ENUM ('stabled', 'training', 'turned_out', 'veterinary');

-- CreateEnum
CREATE TYPE "EventKind" AS ENUM ('drink', 'feed', 'activity', 'posture', 'care');

-- CreateEnum
CREATE TYPE "EventSource" AS ENUM ('vision', 'admin');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'member',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "revoked_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stalls" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "stalls_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cameras" (
    "id" UUID NOT NULL,
    "stall_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "stream_url" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "cameras_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "horses" (
    "id" UUID NOT NULL,
    "owner_id" UUID,
    "stall_id" UUID,
    "name" TEXT NOT NULL,
    "breed" TEXT NOT NULL,
    "birth_year" INTEGER NOT NULL,
    "height_hands" DECIMAL(4,1) NOT NULL,
    "discipline" TEXT NOT NULL,
    "coat_label" TEXT NOT NULL,
    "coat_preset" "CoatPreset" NOT NULL,
    "lineage" TEXT NOT NULL DEFAULT '',
    "status" "HorseStatus" NOT NULL DEFAULT 'stabled',
    "daily_water_target_l" DECIMAL(5,1) NOT NULL DEFAULT 38.5,
    "daily_feed_kg" DECIMAL(5,1) NOT NULL DEFAULT 9.5,
    "daily_active_goal_h" DECIMAL(4,1) NOT NULL DEFAULT 4,
    "daily_care_scheduled" INTEGER NOT NULL DEFAULT 5,
    "groom_name" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "horses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "horse_stall_stays" (
    "id" UUID NOT NULL,
    "horse_id" UUID NOT NULL,
    "stall_id" UUID NOT NULL,
    "started_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ended_at" TIMESTAMPTZ,

    CONSTRAINT "horse_stall_stays_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vision_sources" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "key_prefix" TEXT NOT NULL,
    "key_hash" TEXT NOT NULL,
    "camera_id" UUID,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_seen_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vision_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "horse_events" (
    "id" UUID NOT NULL,
    "horse_id" UUID NOT NULL,
    "stall_id" UUID,
    "kind" "EventKind" NOT NULL,
    "started_at" TIMESTAMPTZ NOT NULL,
    "ended_at" TIMESTAMPTZ,
    "data" JSONB NOT NULL DEFAULT '{}',
    "confidence" DECIMAL(4,3),
    "source" "EventSource" NOT NULL DEFAULT 'vision',
    "external_id" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "horse_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_reports" (
    "id" UUID NOT NULL,
    "horse_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "title" TEXT NOT NULL,
    "mood" TEXT NOT NULL,
    "wellness" DECIMAL(4,3) NOT NULL,
    "litres" DECIMAL(6,2) NOT NULL,
    "litres_target" DECIMAL(6,2) NOT NULL,
    "kilograms" DECIMAL(6,2) NOT NULL,
    "eaten" DECIMAL(4,3) NOT NULL,
    "active_hours" DECIMAL(5,2) NOT NULL,
    "active_goal_hours" DECIMAL(5,2) NOT NULL,
    "care_visits" INTEGER NOT NULL,
    "care_scheduled" INTEGER NOT NULL,
    "moments" JSONB NOT NULL DEFAULT '[]',
    "edited_by_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "daily_reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_token_hash_key" ON "refresh_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "refresh_tokens_user_id_idx" ON "refresh_tokens"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "stalls_code_key" ON "stalls"("code");

-- CreateIndex
CREATE INDEX "cameras_stall_id_idx" ON "cameras"("stall_id");

-- CreateIndex
CREATE UNIQUE INDEX "horses_stall_id_key" ON "horses"("stall_id");

-- CreateIndex
CREATE INDEX "horses_owner_id_idx" ON "horses"("owner_id");

-- CreateIndex
CREATE INDEX "horse_stall_stays_stall_id_started_at_idx" ON "horse_stall_stays"("stall_id", "started_at");

-- CreateIndex
CREATE INDEX "horse_stall_stays_horse_id_idx" ON "horse_stall_stays"("horse_id");

-- CreateIndex
CREATE UNIQUE INDEX "vision_sources_key_hash_key" ON "vision_sources"("key_hash");

-- CreateIndex
CREATE UNIQUE INDEX "horse_events_external_id_key" ON "horse_events"("external_id");

-- CreateIndex
CREATE INDEX "horse_events_horse_id_started_at_idx" ON "horse_events"("horse_id", "started_at");

-- CreateIndex
CREATE UNIQUE INDEX "daily_reports_horse_id_date_key" ON "daily_reports"("horse_id", "date");

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cameras" ADD CONSTRAINT "cameras_stall_id_fkey" FOREIGN KEY ("stall_id") REFERENCES "stalls"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "horses" ADD CONSTRAINT "horses_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "horses" ADD CONSTRAINT "horses_stall_id_fkey" FOREIGN KEY ("stall_id") REFERENCES "stalls"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "horse_stall_stays" ADD CONSTRAINT "horse_stall_stays_horse_id_fkey" FOREIGN KEY ("horse_id") REFERENCES "horses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "horse_stall_stays" ADD CONSTRAINT "horse_stall_stays_stall_id_fkey" FOREIGN KEY ("stall_id") REFERENCES "stalls"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vision_sources" ADD CONSTRAINT "vision_sources_camera_id_fkey" FOREIGN KEY ("camera_id") REFERENCES "cameras"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "horse_events" ADD CONSTRAINT "horse_events_horse_id_fkey" FOREIGN KEY ("horse_id") REFERENCES "horses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "horse_events" ADD CONSTRAINT "horse_events_stall_id_fkey" FOREIGN KEY ("stall_id") REFERENCES "stalls"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_reports" ADD CONSTRAINT "daily_reports_horse_id_fkey" FOREIGN KEY ("horse_id") REFERENCES "horses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
