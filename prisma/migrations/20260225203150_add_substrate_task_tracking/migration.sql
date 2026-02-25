-- AlterTable
ALTER TABLE "SubstrateLaunch" ADD COLUMN     "substrateTaskId" TEXT,
ADD COLUMN     "substrateUserId" TEXT,
ADD COLUMN     "taskError" TEXT,
ADD COLUMN     "taskPrUrl" TEXT,
ADD COLUMN     "taskStatus" TEXT,
ADD COLUMN     "taskUpdatedAt" TIMESTAMP(3);
