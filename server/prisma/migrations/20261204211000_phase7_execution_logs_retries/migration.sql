-- CreateEnum
CREATE TYPE "FollowUpExecutionStatus" AS ENUM ('SENT', 'RETRY_SCHEDULED', 'FAILED', 'CANCELLED', 'SKIPPED');

-- CreateEnum
CREATE TYPE "OrchestrationTriggerType" AS ENUM ('BACKGROUND', 'MANUAL', 'STARTUP_RECOVERY');

-- CreateEnum
CREATE TYPE "OrchestrationRunStatus" AS ENUM ('RUNNING', 'COMPLETED', 'INTERRUPTED', 'FAILED');

-- AlterTable
ALTER TABLE "follow_ups" ADD COLUMN     "attemptCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "lastAttemptAt" TIMESTAMP(3),
ADD COLUMN     "lastError" TEXT,
ADD COLUMN     "maxAttempts" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN     "nextRetryAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "follow_up_executions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "followUpId" TEXT NOT NULL,
    "outreachEmailId" TEXT,
    "status" "FollowUpExecutionStatus" NOT NULL,
    "attemptNumber" INTEGER NOT NULL DEFAULT 1,
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "metadata" JSONB,
    "executedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "follow_up_executions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orchestration_runs" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "triggerType" "OrchestrationTriggerType" NOT NULL DEFAULT 'BACKGROUND',
    "status" "OrchestrationRunStatus" NOT NULL DEFAULT 'RUNNING',
    "syncedReplies" INTEGER NOT NULL DEFAULT 0,
    "refreshedDue" INTEGER NOT NULL DEFAULT 0,
    "scheduledDrafts" INTEGER NOT NULL DEFAULT 0,
    "dispatchedSent" INTEGER NOT NULL DEFAULT 0,
    "retryScheduled" INTEGER NOT NULL DEFAULT 0,
    "errorCount" INTEGER NOT NULL DEFAULT 0,
    "errorsJson" JSONB,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "orchestration_runs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "follow_up_executions_userId_executedAt_idx" ON "follow_up_executions"("userId", "executedAt");

-- CreateIndex
CREATE INDEX "follow_up_executions_followUpId_executedAt_idx" ON "follow_up_executions"("followUpId", "executedAt");

-- CreateIndex
CREATE INDEX "orchestration_runs_userId_startedAt_idx" ON "orchestration_runs"("userId", "startedAt");

-- CreateIndex
CREATE INDEX "orchestration_runs_status_startedAt_idx" ON "orchestration_runs"("status", "startedAt");

-- CreateIndex
CREATE INDEX "follow_ups_userId_status_nextRetryAt_idx" ON "follow_ups"("userId", "status", "nextRetryAt");

-- AddForeignKey
ALTER TABLE "follow_up_executions" ADD CONSTRAINT "follow_up_executions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follow_up_executions" ADD CONSTRAINT "follow_up_executions_followUpId_fkey" FOREIGN KEY ("followUpId") REFERENCES "follow_ups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orchestration_runs" ADD CONSTRAINT "orchestration_runs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

