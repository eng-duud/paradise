-- Telegram Notifications, Admin Alerts & Broadcast Campaigns Center
-- Safe to run multiple times (idempotent).

ALTER TABLE "SiteSettings"
  ADD COLUMN IF NOT EXISTS "telegramAdminChatId" TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "telegramNotifyCustomerOrders" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "telegramNotifyAdminNewOrders" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "telegramNotifyAdminLowStock" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS "TelegramCampaign" (
  "id" TEXT NOT NULL,
  "type" TEXT NOT NULL DEFAULT 'BROADCAST',
  "audience" TEXT NOT NULL DEFAULT 'LINKED_ALL',
  "targetUserId" TEXT,
  "title" TEXT NOT NULL DEFAULT '',
  "message" TEXT NOT NULL,
  "imageUrl" TEXT,
  "buttonText" TEXT,
  "buttonUrl" TEXT,
  "totalRecipients" INTEGER NOT NULL DEFAULT 0,
  "sentCount" INTEGER NOT NULL DEFAULT 0,
  "failedCount" INTEGER NOT NULL DEFAULT 0,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "TelegramCampaign_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "TelegramCampaign_createdAt_idx"
  ON "TelegramCampaign" ("createdAt" DESC);

ALTER TABLE "TelegramCampaign" ENABLE ROW LEVEL SECURITY;
