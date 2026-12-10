-- AlterEnum
ALTER TYPE "ReplyClassification" ADD VALUE 'OBJECTION';

-- AlterTable
ALTER TABLE "conversations" ADD COLUMN     "objectionTopic" TEXT,
ADD COLUMN     "outOfOfficeUntil" TIMESTAMP(3);

