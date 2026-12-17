-- Installation certificate rework (2026-12-17): no technician / homeowner links (signed-in users
-- only), an "in progress by" lock, check-ups that walk the home again. Run once after
-- 2026-12-16-birthcert.sql.
DROP TABLE IF EXISTS "birthcert_access";
ALTER TABLE "birthcert" ALTER COLUMN "work_order" SET DEFAULT '';
ALTER TABLE "birthcert" ADD COLUMN IF NOT EXISTS "lock" JSONB;
ALTER TABLE "birthcert_checkups" ALTER COLUMN "result" DROP NOT NULL;
ALTER TABLE "birthcert_checkups" ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'draft';
ALTER TABLE "birthcert_checkups" ADD COLUMN IF NOT EXISTS "draft" JSONB;
ALTER TABLE "birthcert_checkups" ADD COLUMN IF NOT EXISTS "lock" JSONB;
ALTER TABLE "birthcert_checkups" ADD COLUMN IF NOT EXISTS "finished_at" TIMESTAMP(3);
