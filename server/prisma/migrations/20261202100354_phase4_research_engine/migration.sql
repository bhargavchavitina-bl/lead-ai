-- CreateEnum
CREATE TYPE "ResearchJobStatus" AS ENUM ('PENDING', 'COLLECTING_INFO', 'ANALYZING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "ResearchSourceType" AS ENUM ('OFFICIAL_WEBSITE', 'WEB_SEARCH', 'USER_SUPPLIED');

-- CreateEnum
CREATE TYPE "ConfidenceLevel" AS ENUM ('HIGH', 'MEDIUM', 'LOW');

-- CreateEnum
CREATE TYPE "IcpFitClassification" AS ENUM ('HIGH_FIT', 'MODERATE_FIT', 'LOW_FIT', 'POOR_FIT');

-- AlterTable
ALTER TABLE "companies" ADD COLUMN     "lastResearchedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "icp_profiles" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT 'Default B2B Automation ICP',
    "isDefault" BOOLEAN NOT NULL DEFAULT true,
    "targetIndustries" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "targetCompanySizes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "targetGeographies" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "businessModels" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "servicesOffered" TEXT NOT NULL,
    "criteriaWeights" JSONB NOT NULL,
    "disqualifiers" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "minHighFitScore" INTEGER NOT NULL DEFAULT 80,
    "minModerateFitScore" INTEGER NOT NULL DEFAULT 60,
    "minLowFitScore" INTEGER NOT NULL DEFAULT 40,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "icp_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "research_reports" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "leadId" TEXT,
    "icpProfileId" TEXT,
    "status" "ResearchJobStatus" NOT NULL DEFAULT 'PENDING',
    "stageMessage" TEXT,
    "errorMessage" TEXT,
    "providerUsed" TEXT,
    "searchProviderStatus" TEXT,
    "modelUsed" TEXT,
    "companyOverview" JSONB,
    "verifiedFacts" JSONB,
    "inferencesSummary" JSONB,
    "unknownInformation" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "painPointHypotheses" JSONB,
    "automationOpportunities" JSONB,
    "decisionMakerRoles" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "icpEvaluation" JSONB,
    "leadScoreBreakdown" JSONB,
    "overallIcpScore" INTEGER,
    "icpClassification" "IcpFitClassification",
    "overallLeadScore" INTEGER,
    "confidenceLevel" "ConfidenceLevel",
    "confidenceScore" INTEGER,
    "positiveSignals" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "negativeSignals" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "recommendedOutreachAngle" TEXT,
    "suggestedNextAction" TEXT,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "research_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "research_sources" (
    "id" TEXT NOT NULL,
    "reportId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "domain" TEXT,
    "snippet" TEXT,
    "sourceType" "ResearchSourceType" NOT NULL DEFAULT 'OFFICIAL_WEBSITE',
    "publishedAt" TIMESTAMP(3),
    "fetchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "research_sources_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "icp_profiles_userId_isDefault_idx" ON "icp_profiles"("userId", "isDefault");

-- CreateIndex
CREATE INDEX "research_reports_userId_createdAt_idx" ON "research_reports"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "research_reports_companyId_createdAt_idx" ON "research_reports"("companyId", "createdAt");

-- CreateIndex
CREATE INDEX "research_reports_leadId_createdAt_idx" ON "research_reports"("leadId", "createdAt");

-- CreateIndex
CREATE INDEX "research_reports_userId_companyId_status_idx" ON "research_reports"("userId", "companyId", "status");

-- CreateIndex
CREATE INDEX "research_sources_reportId_idx" ON "research_sources"("reportId");

-- CreateIndex
CREATE INDEX "research_sources_userId_idx" ON "research_sources"("userId");

-- AddForeignKey
ALTER TABLE "icp_profiles" ADD CONSTRAINT "icp_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "research_reports" ADD CONSTRAINT "research_reports_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "research_reports" ADD CONSTRAINT "research_reports_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "research_reports" ADD CONSTRAINT "research_reports_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "research_reports" ADD CONSTRAINT "research_reports_icpProfileId_fkey" FOREIGN KEY ("icpProfileId") REFERENCES "icp_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "research_sources" ADD CONSTRAINT "research_sources_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "research_reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "research_sources" ADD CONSTRAINT "research_sources_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
