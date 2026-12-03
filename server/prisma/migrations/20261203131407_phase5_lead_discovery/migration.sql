-- CreateEnum
CREATE TYPE "DiscoveryJobStatus" AS ENUM ('PENDING', 'SEARCHING', 'QUALIFYING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "DiscoveryProspectStatus" AS ENUM ('DISCOVERED', 'SAVED', 'DISMISSED');

-- AlterTable
ALTER TABLE "companies" ADD COLUMN     "normalizedDomain" TEXT;

-- CreateTable
CREATE TABLE "discovery_jobs" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "icpProfileId" TEXT,
    "industry" TEXT NOT NULL,
    "location" TEXT,
    "companySize" TEXT,
    "keywords" TEXT,
    "targetUrls" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "maxResults" INTEGER NOT NULL DEFAULT 5,
    "status" "DiscoveryJobStatus" NOT NULL DEFAULT 'PENDING',
    "progressPct" INTEGER NOT NULL DEFAULT 0,
    "stageMessage" TEXT,
    "errorMessage" TEXT,
    "providerUsed" TEXT,
    "searchProviderStatus" TEXT,
    "modelUsed" TEXT,
    "totalCandidatesFound" INTEGER NOT NULL DEFAULT 0,
    "totalQualified" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "discovery_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "discovered_prospects" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "website" TEXT,
    "normalizedDomain" TEXT,
    "industry" TEXT,
    "location" TEXT,
    "country" TEXT,
    "companySize" TEXT,
    "verifiedSummary" TEXT,
    "verifiedFacts" JSONB,
    "unknownInformation" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "sources" JSONB,
    "contactName" TEXT,
    "contactRole" TEXT,
    "contactEmail" TEXT,
    "linkedinUrl" TEXT,
    "qualificationScore" INTEGER NOT NULL DEFAULT 0,
    "qualificationStatus" "QualificationStatus" NOT NULL DEFAULT 'PENDING',
    "icpClassification" "IcpFitClassification",
    "industryRelevanceScore" INTEGER NOT NULL DEFAULT 0,
    "industryRelevanceReason" TEXT,
    "companyFitScore" INTEGER NOT NULL DEFAULT 0,
    "companyFitReason" TEXT,
    "potentialBusinessNeeds" JSONB,
    "qualificationReason" TEXT,
    "confidenceLevel" "ConfidenceLevel" NOT NULL DEFAULT 'LOW',
    "confidenceScore" INTEGER NOT NULL DEFAULT 0,
    "recommendedNextAction" TEXT,
    "status" "DiscoveryProspectStatus" NOT NULL DEFAULT 'DISCOVERED',
    "savedCompanyId" TEXT,
    "savedLeadId" TEXT,
    "savedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "discovered_prospects_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "discovery_jobs_userId_createdAt_idx" ON "discovery_jobs"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "discovery_jobs_userId_status_idx" ON "discovery_jobs"("userId", "status");

-- CreateIndex
CREATE INDEX "discovered_prospects_jobId_qualificationScore_idx" ON "discovered_prospects"("jobId", "qualificationScore");

-- CreateIndex
CREATE INDEX "discovered_prospects_userId_normalizedDomain_idx" ON "discovered_prospects"("userId", "normalizedDomain");

-- CreateIndex
CREATE INDEX "discovered_prospects_userId_status_idx" ON "discovered_prospects"("userId", "status");

-- CreateIndex
CREATE INDEX "companies_userId_normalizedDomain_idx" ON "companies"("userId", "normalizedDomain");

-- AddForeignKey
ALTER TABLE "discovery_jobs" ADD CONSTRAINT "discovery_jobs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discovery_jobs" ADD CONSTRAINT "discovery_jobs_icpProfileId_fkey" FOREIGN KEY ("icpProfileId") REFERENCES "icp_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discovered_prospects" ADD CONSTRAINT "discovered_prospects_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "discovery_jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discovered_prospects" ADD CONSTRAINT "discovered_prospects_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discovered_prospects" ADD CONSTRAINT "discovered_prospects_savedCompanyId_fkey" FOREIGN KEY ("savedCompanyId") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discovered_prospects" ADD CONSTRAINT "discovered_prospects_savedLeadId_fkey" FOREIGN KEY ("savedLeadId") REFERENCES "leads"("id") ON DELETE SET NULL ON UPDATE CASCADE;
