-- CreateEnum
CREATE TYPE "communication_type" AS ENUM ('call', 'email', 'meeting', 'note');

-- CreateTable
CREATE TABLE "communications" (
    "id" UUID NOT NULL,
    "type" "communication_type" NOT NULL,
    "text" VARCHAR(10000) NOT NULL,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL,
    "company_id" UUID NOT NULL,
    "contact_id" UUID,
    "author_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "communications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "communications_company_id_occurred_at_idx" ON "communications"("company_id", "occurred_at");

-- CreateIndex
CREATE INDEX "communications_contact_id_occurred_at_idx" ON "communications"("contact_id", "occurred_at");

-- CreateIndex
CREATE INDEX "communications_author_id_idx" ON "communications"("author_id");

-- AddForeignKey
ALTER TABLE "communications" ADD CONSTRAINT "communications_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "communications" ADD CONSTRAINT "communications_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "communications" ADD CONSTRAINT "communications_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

