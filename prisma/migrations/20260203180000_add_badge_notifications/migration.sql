-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'BADGE_EARNED';

-- AlterTable
ALTER TABLE "Notification" ADD COLUMN "badgeKey" "BadgeKey";
ALTER TABLE "Notification" ALTER COLUMN "feedbackId" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Notification_userId_type_badgeKey_key" ON "Notification"("userId", "type", "badgeKey");
