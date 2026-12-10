-- CreateEnum
CREATE TYPE "OutreachEmailType" AS ENUM ('INITIAL', 'FOLLOW_UP');

-- CreateEnum
CREATE TYPE "DeliveryStatus" AS ENUM ('PENDING', 'SENT', 'DELIVERED', 'BOUNCED', 'FAILED');

-- CreateEnum
CREATE TYPE "GmailConnectionStatus" AS ENUM ('DISCONNECTED', 'CONNECTED', 'EXPIRED', 'ERROR');

-- AlterEnum
ALTER TYPE "CampaignStatus" ADD VALUE 'PENDING_APPROVAL';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "FollowUpStatus" ADD VALUE 'PENDING_APPROVAL';
ALTER TYPE "FollowUpStatus" ADD VALUE 'APPROVED';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "OutreachStatus" ADD VALUE 'APPROVED';
ALTER TYPE "OutreachStatus" ADD VALUE 'REJECTED';
ALTER TYPE "OutreachStatus" ADD VALUE 'BOUNCED';

-- AlterEnum
ALTER TYPE "ReplyClassification" ADD VALUE 'NEEDS_MORE_INFO';

-- AlterTable
ALTER TABLE "conversation_messages" ADD COLUMN     "gmailMessageId" TEXT,
ADD COLUMN     "isBounce" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "conversations" ADD COLUMN     "aiConfidence" INTEGER,
ADD COLUMN     "aiRationale" TEXT,
ADD COLUMN     "classifiedAt" TIMESTAMP(3),
ADD COLUMN     "gmailThreadId" TEXT,
ADD COLUMN     "suggestedNextAction" TEXT;

-- AlterTable
ALTER TABLE "follow_ups" ADD COLUMN     "aiGenerated" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "approvedAt" TIMESTAMP(3),
ADD COLUMN     "approvedById" TEXT,
ADD COLUMN     "cancelledReason" TEXT,
ADD COLUMN     "intervalDays" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN     "sentAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "leads" ADD COLUMN     "optOutReason" TEXT,
ADD COLUMN     "optedOut" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "optedOutAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "outreach_emails" ADD COLUMN     "aiGenerated" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "approvedAt" TIMESTAMP(3),
ADD COLUMN     "approvedById" TEXT,
ADD COLUMN     "approvedByName" TEXT,
ADD COLUMN     "assumptionsUsed" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "deliveryStatus" "DeliveryStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "emailType" "OutreachEmailType" NOT NULL DEFAULT 'INITIAL',
ADD COLUMN     "errorMessage" TEXT,
ADD COLUMN     "followUpId" TEXT,
ADD COLUMN     "gmailMessageId" TEXT,
ADD COLUMN     "gmailThreadId" TEXT,
ADD COLUMN     "idempotencyKey" TEXT,
ADD COLUMN     "modelUsed" TEXT,
ADD COLUMN     "rejectedAt" TIMESTAMP(3),
ADD COLUMN     "rejectionReason" TEXT,
ADD COLUMN     "sendAttempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "verifiedFactsUsed" JSONB;

-- CreateTable
CREATE TABLE "gmail_connections" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "email" TEXT,
    "encryptedAccessToken" TEXT,
    "encryptedRefreshToken" TEXT,
    "tokenExpiresAt" TIMESTAMP(3),
    "scope" TEXT,
    "status" "GmailConnectionStatus" NOT NULL DEFAULT 'DISCONNECTED',
    "oauthState" TEXT,
    "oauthStateExpiresAt" TIMESTAMP(3),
    "lastSyncedAt" TIMESTAMP(3),
    "lastHistoryId" TEXT,
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "gmail_connections_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "gmail_connections_userId_key" ON "gmail_connections"("userId");

-- CreateIndex
CREATE INDEX "gmail_connections_oauthState_idx" ON "gmail_connections"("oauthState");

-- CreateIndex
CREATE UNIQUE INDEX "conversation_messages_gmailMessageId_key" ON "conversation_messages"("gmailMessageId");

-- CreateIndex
CREATE UNIQUE INDEX "conversations_gmailThreadId_key" ON "conversations"("gmailThreadId");

-- CreateIndex
CREATE INDEX "follow_ups_userId_status_scheduledAt_idx" ON "follow_ups"("userId", "status", "scheduledAt");

-- CreateIndex
CREATE INDEX "leads_userId_optedOut_idx" ON "leads"("userId", "optedOut");

-- CreateIndex
CREATE UNIQUE INDEX "outreach_emails_gmailMessageId_key" ON "outreach_emails"("gmailMessageId");

-- CreateIndex
CREATE UNIQUE INDEX "outreach_emails_idempotencyKey_key" ON "outreach_emails"("idempotencyKey");

-- CreateIndex
CREATE INDEX "outreach_emails_followUpId_idx" ON "outreach_emails"("followUpId");

-- CreateIndex
CREATE INDEX "outreach_emails_gmailThreadId_idx" ON "outreach_emails"("gmailThreadId");

-- AddForeignKey
ALTER TABLE "outreach_emails" ADD CONSTRAINT "outreach_emails_followUpId_fkey" FOREIGN KEY ("followUpId") REFERENCES "follow_ups"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gmail_connections" ADD CONSTRAINT "gmail_connections_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

