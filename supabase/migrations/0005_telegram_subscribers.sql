-- Track all Telegram bot visitors (registered customers + unregistered visitors) for broadcasts
-- Safe to run multiple times (idempotent).

CREATE TABLE IF NOT EXISTS "TelegramSubscriber" (
  "telegramUserId" TEXT NOT NULL,
  "chatId" TEXT NOT NULL,
  "username" TEXT,
  "firstName" TEXT NOT NULL DEFAULT '',
  "lastName" TEXT NOT NULL DEFAULT '',
  "userId" TEXT,
  "phone" TEXT,
  "isBlocked" BOOLEAN NOT NULL DEFAULT false,
  "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "TelegramSubscriber_pkey" PRIMARY KEY ("telegramUserId")
);

CREATE INDEX IF NOT EXISTS "TelegramSubscriber_isBlocked_idx"
  ON "TelegramSubscriber" ("isBlocked");

CREATE INDEX IF NOT EXISTS "TelegramSubscriber_userId_idx"
  ON "TelegramSubscriber" ("userId");

ALTER TABLE "TelegramSubscriber" ENABLE ROW LEVEL SECURITY;

INSERT INTO "TelegramSubscriber" ("telegramUserId", "chatId", "username", "firstName", "userId", "phone")
SELECT
  u."telegramUserId",
  u."telegramUserId",
  u."telegramUsername",
  u."name",
  u."id",
  u."phone"
FROM "User" u
WHERE u."telegramUserId" IS NOT NULL
  AND u."telegramUserId" <> ''
  AND u."role" = 'CUSTOMER'
ON CONFLICT ("telegramUserId") DO UPDATE SET
  "userId" = COALESCE("TelegramSubscriber"."userId", EXCLUDED."userId"),
  "phone" = COALESCE("TelegramSubscriber"."phone", EXCLUDED."phone"),
  "username" = COALESCE(EXCLUDED."username", "TelegramSubscriber"."username");
