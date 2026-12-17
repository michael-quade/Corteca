-- Installation certificate: a sealed certificate can be retired (equipment replaced, install redone,
-- new customer) so the home can get a new one; who / when / why is kept here, the sealed revisions
-- stay as they are. Run once after 2026-12-17-birthcert-rework.sql.
ALTER TABLE "birthcert" ADD COLUMN IF NOT EXISTS "retired" JSONB;
