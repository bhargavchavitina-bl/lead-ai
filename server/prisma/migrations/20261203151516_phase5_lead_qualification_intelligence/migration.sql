-- CreateEnum
CREATE TYPE "LeadPriority" AS ENUM ('HIGH_PRIORITY', 'MEDIUM_PRIORITY', 'LOW_PRIORITY');

-- AlterTable
ALTER TABLE "icp_profiles" ADD COLUMN     "businessRequirements" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "customerPainPoints" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "qualificationWeights" JSONB;

-- AlterTable
ALTER TABLE "leads" ADD COLUMN     "lastQualifiedAt" TIMESTAMP(3),
ADD COLUMN     "priorityLevel" "LeadPriority" NOT NULL DEFAULT 'LOW_PRIORITY';

-- CreateTable
CREATE TABLE "lead_qualifications" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "companyId" TEXT,
    "icpProfileId" TEXT,
    "overallScore" INTEGER NOT NULL,
    "priorityLevel" "LeadPriority" NOT NULL,
    "qualificationStatus" "QualificationStatus" NOT NULL,
    "isIcpMatch" BOOLEAN NOT NULL DEFAULT false,
    "scoringBreakdown" JSONB NOT NULL,
    "scoreExplanation" TEXT NOT NULL,
    "aiExplanation" TEXT NOT NULL,
    "opportunities" JSONB NOT NULL,
    "verifiedFacts" JSONB NOT NULL,
    "assumptions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "missingInformation" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "confidenceLevel" "ConfidenceLevel" NOT NULL DEFAULT 'LOW',
    "confidenceScore" INTEGER NOT NULL DEFAULT 0,
    "modelUsed" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lead_qualifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "lead_qualifications_userId_createdAt_idx" ON "lead_qualifications"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "lead_qualifications_leadId_createdAt_idx" ON "lead_qualifications"("leadId", "createdAt");

-- CreateIndex
CREATE INDEX "lead_qualifications_userId_priorityLevel_idx" ON "lead_qualifications"("userId", "priorityLevel");

-- CreateIndex
CREATE INDEX "leads_userId_priorityLevel_idx" ON "leads"("userId", "priorityLevel");

-- AddForeignKey
ALTER TABLE "lead_qualifications" ADD CONSTRAINT "lead_qualifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_qualifications" ADD CONSTRAINT "lead_qualifications_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_qualifications" ADD CONSTRAINT "lead_qualifications_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_qualifications" ADD CONSTRAINT "lead_qualifications_icpProfileId_fkey" FOREIGN KEY ("icpProfileId") REFERENCES "icp_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
