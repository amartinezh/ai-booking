-- 🩺 Atención médica en AgenIA, modo ensayo (docs/PLAN_ATENCION_MEDICA.md, Fase 2).
-- Solo agrega: tres tablas vacías y una columna nula. Nace apagada.

-- AlterTable
ALTER TABLE "HospitalMirrorConfig" ADD COLUMN     "atencionMedica" JSONB;

-- CreateTable
CREATE TABLE "ClinicalAttention" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "appointmentId" TEXT NOT NULL,
    "patientProfileId" TEXT NOT NULL,
    "doctorUserId" TEXT NOT NULL,
    "templateCode" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "content" TEXT NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "finishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClinicalAttention_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClinicalCatalogItem" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "search" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "seenAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClinicalCatalogItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClinicalCatalogSync" (
    "organizationId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "syncedAt" TIMESTAMP(3) NOT NULL,
    "count" INTEGER NOT NULL,

    CONSTRAINT "ClinicalCatalogSync_pkey" PRIMARY KEY ("organizationId","kind")
);

-- CreateIndex
CREATE UNIQUE INDEX "ClinicalAttention_appointmentId_key" ON "ClinicalAttention"("appointmentId");

-- CreateIndex
CREATE INDEX "ClinicalAttention_organizationId_status_idx" ON "ClinicalAttention"("organizationId", "status");

-- CreateIndex
CREATE INDEX "ClinicalAttention_patientProfileId_idx" ON "ClinicalAttention"("patientProfileId");

-- CreateIndex
CREATE UNIQUE INDEX "ClinicalCatalogItem_organizationId_kind_code_key" ON "ClinicalCatalogItem"("organizationId", "kind", "code");

-- AddForeignKey
ALTER TABLE "ClinicalAttention" ADD CONSTRAINT "ClinicalAttention_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalAttention" ADD CONSTRAINT "ClinicalAttention_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalAttention" ADD CONSTRAINT "ClinicalAttention_patientProfileId_fkey" FOREIGN KEY ("patientProfileId") REFERENCES "PatientProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalCatalogItem" ADD CONSTRAINT "ClinicalCatalogItem_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalCatalogSync" ADD CONSTRAINT "ClinicalCatalogSync_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

