-- Installation certificate (BirthCert) tables (prisma models BirthCert*). Run once in the Neon
-- SQL editor (port 5432 is blocked from the office, so `prisma db push` can't run there).
CREATE TABLE IF NOT EXISTS "birthcert" (
    "id" TEXT NOT NULL,
    "network_id" TEXT NOT NULL,
    "work_order" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "revision" INTEGER NOT NULL DEFAULT 1,
    "draft" JSONB,
    "summary" JSONB,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "birthcert_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "birthcert_revisions" (
    "cert_id" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "sealed_at" TIMESTAMP(3) NOT NULL,
    "record" JSONB NOT NULL,
    "manifest" JSONB NOT NULL,
    "file_ids" JSONB NOT NULL,
    "seal" TEXT NOT NULL,

    CONSTRAINT "birthcert_revisions_pkey" PRIMARY KEY ("cert_id","revision")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "birthcert_files" (
    "id" TEXT NOT NULL,
    "cert_id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "data" BYTEA,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),
    "deleted_by" TEXT,

    CONSTRAINT "birthcert_files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "birthcert_access" (
    "id" TEXT NOT NULL,
    "cert_id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "session_hash" TEXT,
    "technician_id" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3),
    "redeemed_at" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),

    CONSTRAINT "birthcert_access_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "birthcert_audit" (
    "id" SERIAL NOT NULL,
    "cert_id" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "role" TEXT NOT NULL,
    "actor" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "detail" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "birthcert_audit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "birthcert_checkups" (
    "id" TEXT NOT NULL,
    "cert_id" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "by" TEXT NOT NULL,
    "result" JSONB NOT NULL,

    CONSTRAINT "birthcert_checkups_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "birthcert_network_id_idx" ON "birthcert"("network_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "birthcert_files_cert_id_idx" ON "birthcert_files"("cert_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "birthcert_access_token_hash_key" ON "birthcert_access"("token_hash");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "birthcert_access_session_hash_key" ON "birthcert_access"("session_hash");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "birthcert_access_cert_id_idx" ON "birthcert_access"("cert_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "birthcert_audit_cert_id_at_idx" ON "birthcert_audit"("cert_id", "at");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "birthcert_checkups_cert_id_at_idx" ON "birthcert_checkups"("cert_id", "at");

-- AddForeignKey
ALTER TABLE "birthcert_revisions" ADD CONSTRAINT "birthcert_revisions_cert_id_fkey" FOREIGN KEY ("cert_id") REFERENCES "birthcert"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "birthcert_files" ADD CONSTRAINT "birthcert_files_cert_id_fkey" FOREIGN KEY ("cert_id") REFERENCES "birthcert"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "birthcert_access" ADD CONSTRAINT "birthcert_access_cert_id_fkey" FOREIGN KEY ("cert_id") REFERENCES "birthcert"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "birthcert_audit" ADD CONSTRAINT "birthcert_audit_cert_id_fkey" FOREIGN KEY ("cert_id") REFERENCES "birthcert"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "birthcert_checkups" ADD CONSTRAINT "birthcert_checkups_cert_id_fkey" FOREIGN KEY ("cert_id") REFERENCES "birthcert"("id") ON DELETE CASCADE ON UPDATE CASCADE;

