-- Login 2FA OTP challenges delivered via Telegram Bot
CREATE TABLE IF NOT EXISTS "LoginOtpChallenge" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "codeHash" TEXT NOT NULL,
  "telegramChatId" TEXT NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "maxAttempts" INTEGER NOT NULL DEFAULT 5,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "lastSentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "consumedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "LoginOtpChallenge_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "LoginOtpChallenge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "LoginOtpChallenge_userId_createdAt_idx"
  ON "LoginOtpChallenge" ("userId", "createdAt" DESC);

CREATE INDEX IF NOT EXISTS "LoginOtpChallenge_expiresAt_idx"
  ON "LoginOtpChallenge" ("expiresAt");

ALTER TABLE "LoginOtpChallenge" ENABLE ROW LEVEL SECURITY;
