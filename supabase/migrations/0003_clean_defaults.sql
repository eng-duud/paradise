-- Replace verbose essay defaults in SiteSettings with clean minimal defaults.
ALTER TABLE "SiteSettings"
  ALTER COLUMN "taglineAr" SET DEFAULT '',
  ALTER COLUMN "descriptionAr" SET DEFAULT '',
  ALTER COLUMN "announcementEnabled" SET DEFAULT false,
  ALTER COLUMN "announcementText" SET DEFAULT '',
  ALTER COLUMN "footerAboutAr" SET DEFAULT '',
  ALTER COLUMN "copyrightText" SET DEFAULT '© بارادايس',
  ALTER COLUMN "shippingPolicyAr" SET DEFAULT '',
  ALTER COLUMN "returnPolicyAr" SET DEFAULT '',
  ALTER COLUMN "freeShippingThresholdYer" SET DEFAULT NULL,
  ALTER COLUMN "seoTitle" SET DEFAULT 'بارادايس | Paradise',
  ALTER COLUMN "seoDescription" SET DEFAULT '',
  ALTER COLUMN "heroBadgeAr" SET DEFAULT '',
  ALTER COLUMN "heroTitleAr" SET DEFAULT 'بارادايس',
  ALTER COLUMN "heroSubtitleAr" SET DEFAULT '',
  ALTER COLUMN "heroCtaTextAr" SET DEFAULT 'تسوق الآن';
