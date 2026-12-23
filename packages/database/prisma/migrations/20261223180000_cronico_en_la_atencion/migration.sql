-- 🫀 El aviso de paciente crónico en la atención (docs/PLAN_CRONICOS.md §6).
-- Solo agrega: una tabla vacía.

-- CreateTable
CREATE TABLE "PatientChronicData" (
    "patientProfileId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "hisData" TEXT NOT NULL,
    "hisSyncedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PatientChronicData_pkey" PRIMARY KEY ("patientProfileId")
);

-- CreateIndex
CREATE INDEX "PatientChronicData_organizationId_idx" ON "PatientChronicData"("organizationId");

-- AddForeignKey
ALTER TABLE "PatientChronicData" ADD CONSTRAINT "PatientChronicData_patientProfileId_fkey" FOREIGN KEY ("patientProfileId") REFERENCES "PatientProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PatientChronicData" ADD CONSTRAINT "PatientChronicData_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
