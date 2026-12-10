-- CreateEnum
CREATE TYPE "AgentAutonomyMode" AS ENUM ('AUTONOMOUS', 'APPROVAL_REQUIRED', 'DRAFT_ONLY', 'MANUAL_ONLY', 'DISABLED');

-- CreateEnum
CREATE TYPE "AgentRunStatus" AS ENUM ('QUEUED', 'RUNNING', 'AWAITING_APPROVAL', 'COMPLETED', 'PAUSED', 'CANCELLED', 'FAILED', 'INTERRUPTED');

-- CreateEnum
CREATE TYPE "AgentRunTrigger" AS ENUM ('MANUAL', 'SCHEDULER', 'CAMPAIGN', 'STARTUP_RECOVERY');

-- CreateEnum
CREATE TYPE "AgentTaskType" AS ENUM ('DISCOVER_PROSPECTS', 'SAVE_PROSPECT', 'RESEARCH_COMPANY', 'QUALIFY_LEAD', 'ATTACH_TO_CAMPAIGN', 'GENERATE_OUTREACH', 'SEND_APPROVED_OUTREACH', 'SCHEDULE_FOLLOWUP', 'SEND_APPROVED_FOLLOWUP', 'SYNC_REPLIES', 'CLASSIFY_REPLY');

-- CreateEnum
CREATE TYPE "AgentTaskStatus" AS ENUM ('PENDING', 'RUNNING', 'AWAITING_APPROVAL', 'COMPLETED', 'RETRY_SCHEDULED', 'SKIPPED', 'CANCELLED', 'FAILED');

-- AlterTable
ALTER TABLE "agent_configurations" ADD COLUMN     "autoCampaignAssign" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "autoGenerateOutreach" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "autoQualifyEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "autoResearchEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "autoSendApprovedOnly" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "autonomyLevel" "AgentAutonomyMode" NOT NULL DEFAULT 'APPROVAL_REQUIRED',
ADD COLUMN     "consecutiveErrors" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "dailyActionLimit" INTEGER NOT NULL DEFAULT 60,
ADD COLUMN     "dailyAiCallLimit" INTEGER NOT NULL DEFAULT 40,
ADD COLUMN     "dailyTokenBudget" INTEGER NOT NULL DEFAULT 150000,
ADD COLUMN     "lastRunAt" TIMESTAMP(3),
ADD COLUMN     "maxRetryAttempts" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN     "pauseOnErrorStreak" INTEGER NOT NULL DEFAULT 5,
ADD COLUMN     "requireHumanApprovalForSend" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "agent_runs" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "campaignId" TEXT,
    "agentConfigId" TEXT,
    "triggerType" "AgentRunTrigger" NOT NULL DEFAULT 'MANUAL',
    "status" "AgentRunStatus" NOT NULL DEFAULT 'QUEUED',
    "dryRun" BOOLEAN NOT NULL DEFAULT false,
    "goalSummary" TEXT NOT NULL,
    "stageMessage" TEXT,
    "progressPct" INTEGER NOT NULL DEFAULT 0,
    "totalTasks" INTEGER NOT NULL DEFAULT 0,
    "completedTasks" INTEGER NOT NULL DEFAULT 0,
    "failedTasks" INTEGER NOT NULL DEFAULT 0,
    "skippedTasks" INTEGER NOT NULL DEFAULT 0,
    "awaitingApprovalTasks" INTEGER NOT NULL DEFAULT 0,
    "aiCallsUsed" INTEGER NOT NULL DEFAULT 0,
    "estimatedTokensUsed" INTEGER NOT NULL DEFAULT 0,
    "budgetSnapshotJson" JSONB,
    "errorSummary" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "agent_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_tasks" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "campaignId" TEXT,
    "taskType" "AgentTaskType" NOT NULL,
    "status" "AgentTaskStatus" NOT NULL DEFAULT 'PENDING',
    "priority" INTEGER NOT NULL DEFAULT 50,
    "idempotencyKey" TEXT NOT NULL,
    "targetEntityType" TEXT,
    "targetEntityId" TEXT,
    "inputJson" JSONB,
    "outputJson" JSONB,
    "decisionReason" TEXT,
    "requiresApproval" BOOLEAN NOT NULL DEFAULT false,
    "approvalGranted" BOOLEAN NOT NULL DEFAULT false,
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 3,
    "nextRetryAt" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "agent_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_daily_usages" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "usageDate" TEXT NOT NULL,
    "leadsDiscovered" INTEGER NOT NULL DEFAULT 0,
    "researchJobsRun" INTEGER NOT NULL DEFAULT 0,
    "leadsQualified" INTEGER NOT NULL DEFAULT 0,
    "outreachGenerated" INTEGER NOT NULL DEFAULT 0,
    "emailsSent" INTEGER NOT NULL DEFAULT 0,
    "aiCallsUsed" INTEGER NOT NULL DEFAULT 0,
    "estimatedTokens" INTEGER NOT NULL DEFAULT 0,
    "actionsExecuted" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "agent_daily_usages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "agent_runs_userId_createdAt_idx" ON "agent_runs"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "agent_runs_userId_status_idx" ON "agent_runs"("userId", "status");

-- CreateIndex
CREATE INDEX "agent_runs_campaignId_idx" ON "agent_runs"("campaignId");

-- CreateIndex
CREATE INDEX "agent_tasks_userId_status_nextRetryAt_idx" ON "agent_tasks"("userId", "status", "nextRetryAt");

-- CreateIndex
CREATE INDEX "agent_tasks_runId_createdAt_idx" ON "agent_tasks"("runId", "createdAt");

-- CreateIndex
CREATE INDEX "agent_tasks_campaignId_idx" ON "agent_tasks"("campaignId");

-- CreateIndex
CREATE UNIQUE INDEX "agent_tasks_userId_idempotencyKey_key" ON "agent_tasks"("userId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "agent_daily_usages_userId_usageDate_idx" ON "agent_daily_usages"("userId", "usageDate");

-- CreateIndex
CREATE UNIQUE INDEX "agent_daily_usages_userId_usageDate_key" ON "agent_daily_usages"("userId", "usageDate");

-- AddForeignKey
ALTER TABLE "agent_runs" ADD CONSTRAINT "agent_runs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_runs" ADD CONSTRAINT "agent_runs_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_runs" ADD CONSTRAINT "agent_runs_agentConfigId_fkey" FOREIGN KEY ("agentConfigId") REFERENCES "agent_configurations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_tasks" ADD CONSTRAINT "agent_tasks_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_tasks" ADD CONSTRAINT "agent_tasks_runId_fkey" FOREIGN KEY ("runId") REFERENCES "agent_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_tasks" ADD CONSTRAINT "agent_tasks_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_daily_usages" ADD CONSTRAINT "agent_daily_usages_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

