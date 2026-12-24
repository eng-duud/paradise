import crypto from 'node:crypto';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import postgres from 'postgres';
import { normalizePhoneNumber } from './functions/_shared/phone.ts';

dotenv.config();

const DATABASE_URL = process.env.DATABASE_URL?.trim();
if (!DATABASE_URL) {
  console.error('❌ DATABASE_URL is required (Supabase direct Postgres URL).');
  process.exit(1);
}

const ADMIN_SEED_NAME = process.env.ADMIN_SEED_NAME?.trim() || 'المدير';
const rawAdminPhone = process.env.ADMIN_SEED_PHONE?.trim() || '';
const ADMIN_SEED_PASSWORD = process.env.ADMIN_SEED_PASSWORD || '';

const adminPhone = normalizePhoneNumber(rawAdminPhone);
if (!adminPhone) {
  console.error('❌ ADMIN_SEED_PHONE is required and must be a valid phone number.');
  process.exit(1);
}
if (ADMIN_SEED_PASSWORD.length < 8) {
  console.error('❌ ADMIN_SEED_PASSWORD is required and must be at least 8 characters.');
  process.exit(1);
}

const sql = postgres(DATABASE_URL, {
  max: 1,
  prepare: false,
  ssl: DATABASE_URL.includes('localhost') || DATABASE_URL.includes('127.0.0.1') ? false : 'require',
});

async function main() {
  console.log('🌱 Initializing Paradise production settings and admin account...');

  // 1. Minimal clean SiteSettings singleton (no demo contact info, socials, or filler text)
  await sql`
    INSERT INTO "SiteSettings" (
      "id", "storeNameAr", "storeNameEn", "taglineAr", "descriptionAr",
      "announcementEnabled", "announcementText", "announcementLink",
      "contactPhone", "contactWhatsappDisplay", "contactEmail",
      "addressAr", "workingHoursAr", "socialLinks", "footerAboutAr",
      "copyrightText", "shippingPolicyAr", "returnPolicyAr",
      "exchangeRateYerPerSar", "sarRoundingMode", "showSarEquivalent",
      "primaryCurrencyLabel", "secondaryCurrencyLabel", "freeShippingThresholdYer",
      "seoTitle", "seoDescription", "heroBadgeAr", "heroTitleAr",
      "heroSubtitleAr", "heroCtaTextAr", "heroCtaLink", "updatedAt"
    ) VALUES (
      1,
      'بارادايس',
      'Paradise',
      '',
      '',
      false,
      '',
      NULL,
      '',
      '',
      '',
      '',
      '',
      ${sql.json({})},
      '',
      '© بارادايس',
      '',
      '',
      140,
      'CEIL_INT',
      true,
      'ر.ي',
      'ر.س',
      NULL,
      'بارادايس | Paradise',
      '',
      '',
      'بارادايس',
      '',
      'تسوق الآن',
      '/products',
      NOW() AT TIME ZONE 'UTC'
    )
    ON CONFLICT ("id") DO NOTHING
  `;

  // 2. Initial Admin account strictly from environment variables
  const adminPasswordHash = await bcrypt.hash(ADMIN_SEED_PASSWORD, 10);
  await sql`
    INSERT INTO "User" (
      "id", "name", "phone", "passwordHash", "role", "status",
      "verificationMethod", "verifiedAt", "createdAt", "updatedAt"
    ) VALUES (
      ${crypto.randomUUID()}, ${ADMIN_SEED_NAME}, ${adminPhone}, ${adminPasswordHash},
      'ADMIN', 'ACTIVE', 'ADMIN', NOW() AT TIME ZONE 'UTC',
      NOW() AT TIME ZONE 'UTC', NOW() AT TIME ZONE 'UTC'
    )
    ON CONFLICT ("phone") DO UPDATE SET
      "role" = 'ADMIN',
      "status" = 'ACTIVE',
      "verificationMethod" = 'ADMIN',
      "updatedAt" = NOW() AT TIME ZONE 'UTC'
  `;

  console.log(`✅ Production bootstrap complete. Admin phone: ${adminPhone}`);
}

main()
  .catch((err) => {
    console.error('❌ Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await sql.end();
  });
