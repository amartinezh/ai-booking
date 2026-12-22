-- 🩺 Historia clínica del hospital para el médico (docs/PLAN_ATENCION_MEDICA.md, Fase 1).
-- Solo agrega: tres tablas vacías y una columna nula. Nace apagada.

-- AlterTable
ALTER TABLE "HospitalMirrorConfig" ADD COLUMN     "historiaClinica" JSONB;

-- CreateTable
CREATE TABLE "ClinicalHistoryRecord" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "patientProfileId" TEXT NOT NULL,
    "hisKey" TEXT NOT NULL,
    "parentKey" TEXT,
    "kind" TEXT NOT NULL,
    "attendedAt" TIMESTAMP(3) NOT NULL,
    "serviceCode" TEXT,
    "serviceName" TEXT,
    "doctorName" TEXT,
    "content" TEXT NOT NULL,
    "contentHash" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClinicalHistoryRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClinicalHistoryRevision" (
    "id" TEXT NOT NULL,
    "recordId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClinicalHistoryRevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClinicalHistorySync" (
    "patientProfileId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "syncedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClinicalHistorySync_pkey" PRIMARY KEY ("patientProfileId")
);

-- CreateIndex
CREATE INDEX "ClinicalHistoryRecord_patientProfileId_attendedAt_idx" ON "ClinicalHistoryRecord"("patientProfileId", "attendedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ClinicalHistoryRecord_organizationId_hisKey_key" ON "ClinicalHistoryRecord"("organizationId", "hisKey");

-- CreateIndex
CREATE UNIQUE INDEX "ClinicalHistoryRevision_recordId_version_key" ON "ClinicalHistoryRevision"("recordId", "version");

-- CreateIndex
CREATE INDEX "ClinicalHistorySync_organizationId_idx" ON "ClinicalHistorySync"("organizationId");

-- AddForeignKey
ALTER TABLE "ClinicalHistoryRecord" ADD CONSTRAINT "ClinicalHistoryRecord_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalHistoryRecord" ADD CONSTRAINT "ClinicalHistoryRecord_patientProfileId_fkey" FOREIGN KEY ("patientProfileId") REFERENCES "PatientProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalHistoryRevision" ADD CONSTRAINT "ClinicalHistoryRevision_recordId_fkey" FOREIGN KEY ("recordId") REFERENCES "ClinicalHistoryRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalHistorySync" ADD CONSTRAINT "ClinicalHistorySync_patientProfileId_fkey" FOREIGN KEY ("patientProfileId") REFERENCES "PatientProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalHistorySync" ADD CONSTRAINT "ClinicalHistorySync_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

