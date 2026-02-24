-- CreateTable
CREATE TABLE "Label" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT '#6b7280',
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "platformId" TEXT NOT NULL,

    CONSTRAINT "Label_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FeedbackLabel" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "feedbackId" TEXT NOT NULL,
    "labelId" TEXT NOT NULL,

    CONSTRAINT "FeedbackLabel_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Label_platformId_name_key" ON "Label"("platformId", "name");

-- CreateIndex
CREATE INDEX "Label_platformId_name_idx" ON "Label"("platformId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "FeedbackLabel_feedbackId_labelId_key" ON "FeedbackLabel"("feedbackId", "labelId");

-- CreateIndex
CREATE INDEX "FeedbackLabel_feedbackId_idx" ON "FeedbackLabel"("feedbackId");

-- CreateIndex
CREATE INDEX "FeedbackLabel_labelId_idx" ON "FeedbackLabel"("labelId");

-- AddForeignKey
ALTER TABLE "Label" ADD CONSTRAINT "Label_platformId_fkey" FOREIGN KEY ("platformId") REFERENCES "Platform"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FeedbackLabel" ADD CONSTRAINT "FeedbackLabel_feedbackId_fkey" FOREIGN KEY ("feedbackId") REFERENCES "Feedback"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FeedbackLabel" ADD CONSTRAINT "FeedbackLabel_labelId_fkey" FOREIGN KEY ("labelId") REFERENCES "Label"("id") ON DELETE CASCADE ON UPDATE CASCADE;
