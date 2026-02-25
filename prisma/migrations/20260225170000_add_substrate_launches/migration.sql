-- CreateTable
CREATE TABLE "SubstrateLaunch" (
    "id" TEXT NOT NULL,
    "feedbackId" TEXT NOT NULL,
    "redirectUrl" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "launchedBy" TEXT NOT NULL,
    "launchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SubstrateLaunch_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SubstrateLaunch_feedbackId_idx" ON "SubstrateLaunch"("feedbackId");

-- AddForeignKey
ALTER TABLE "SubstrateLaunch" ADD CONSTRAINT "SubstrateLaunch_feedbackId_fkey" FOREIGN KEY ("feedbackId") REFERENCES "Feedback"("id") ON DELETE CASCADE ON UPDATE CASCADE;
