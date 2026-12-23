-- 🫀 Seguimiento de pacientes crónicos (docs/PLAN_CRONICOS.md).
-- Solo agrega: dos tablas vacías.

-- CreateTable
CREATE TABLE "ChronicList" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "requiredExams" JSONB,
    "createdByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChronicList_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChronicPatient" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "listId" TEXT NOT NULL,
    "document" TEXT NOT NULL,
    "listData" TEXT NOT NULL,
    "hisData" TEXT,
    "hisSyncedAt" TIMESTAMP(3),

    CONSTRAINT "ChronicPatient_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ChronicList_organizationId_name_key" ON "ChronicList"("organizationId", "name");

-- CreateIndex
CREATE INDEX "ChronicPatient_organizationId_document_idx" ON "ChronicPatient"("organizationId", "document");

-- CreateIndex
CREATE INDEX "ChronicPatient_organizationId_hisSyncedAt_idx" ON "ChronicPatient"("organizationId", "hisSyncedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ChronicPatient_listId_document_key" ON "ChronicPatient"("listId", "document");

-- AddForeignKey
ALTER TABLE "ChronicList" ADD CONSTRAINT "ChronicList_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChronicPatient" ADD CONSTRAINT "ChronicPatient_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChronicPatient" ADD CONSTRAINT "ChronicPatient_listId_fkey" FOREIGN KEY ("listId") REFERENCES "ChronicList"("id") ON DELETE CASCADE ON UPDATE CASCADE;

