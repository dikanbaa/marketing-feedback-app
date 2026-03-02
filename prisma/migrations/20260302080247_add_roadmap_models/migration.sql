-- CreateEnum
CREATE TYPE "RoadmapReleaseStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "RoadmapItemType" AS ENUM ('FEEDBACK', 'CUSTOM', 'GITHUB_ISSUE');

-- CreateTable
CREATE TABLE "RoadmapRelease" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "targetDate" TIMESTAMP(3),
    "status" "RoadmapReleaseStatus" NOT NULL DEFAULT 'DRAFT',
    "position" INTEGER NOT NULL DEFAULT 0,
    "platformId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RoadmapRelease_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoadmapItem" (
    "id" TEXT NOT NULL,
    "type" "RoadmapItemType" NOT NULL,
    "title" TEXT,
    "description" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "isVisible" BOOLEAN NOT NULL DEFAULT true,
    "roadmapReleaseId" TEXT NOT NULL,
    "feedbackId" TEXT,
    "githubIssueUrl" TEXT,
    "githubIssueNumber" INTEGER,
    "githubIssueState" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RoadmapItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RoadmapRelease_platformId_position_idx" ON "RoadmapRelease"("platformId", "position");

-- CreateIndex
CREATE INDEX "RoadmapRelease_platformId_status_idx" ON "RoadmapRelease"("platformId", "status");

-- CreateIndex
CREATE INDEX "RoadmapItem_roadmapReleaseId_position_idx" ON "RoadmapItem"("roadmapReleaseId", "position");

-- CreateIndex
CREATE INDEX "RoadmapItem_feedbackId_idx" ON "RoadmapItem"("feedbackId");

-- CreateIndex
CREATE UNIQUE INDEX "RoadmapItem_feedbackId_key" ON "RoadmapItem"("feedbackId");

-- AddForeignKey
ALTER TABLE "RoadmapRelease" ADD CONSTRAINT "RoadmapRelease_platformId_fkey" FOREIGN KEY ("platformId") REFERENCES "Platform"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoadmapItem" ADD CONSTRAINT "RoadmapItem_roadmapReleaseId_fkey" FOREIGN KEY ("roadmapReleaseId") REFERENCES "RoadmapRelease"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoadmapItem" ADD CONSTRAINT "RoadmapItem_feedbackId_fkey" FOREIGN KEY ("feedbackId") REFERENCES "Feedback"("id") ON DELETE SET NULL ON UPDATE CASCADE;
