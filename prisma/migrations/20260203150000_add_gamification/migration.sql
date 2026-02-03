-- CreateEnum
CREATE TYPE "BadgeKey" AS ENUM ('FIRST_VOTE', 'FIRST_COMMENT', 'FIRST_IDEA', 'FIRST_SUCCESS', 'FIRST_RELEASE_READ', 'CONTRIBUTOR_BRONZE', 'CONTRIBUTOR_SILVER', 'CONTRIBUTOR_GOLD', 'IDEA_FACTORY_BRONZE', 'IDEA_FACTORY_SILVER', 'IDEA_FACTORY_GOLD', 'COMMUNITY_HELPER_BRONZE', 'COMMUNITY_HELPER_SILVER', 'COMMUNITY_HELPER_GOLD');

-- CreateTable
CREATE TABLE "UserStats" (
    "id" TEXT NOT NULL,
    "totalPoints" INTEGER NOT NULL DEFAULT 0,
    "voteCount" INTEGER NOT NULL DEFAULT 0,
    "commentCount" INTEGER NOT NULL DEFAULT 0,
    "ideaCount" INTEGER NOT NULL DEFAULT 0,
    "successCount" INTEGER NOT NULL DEFAULT 0,
    "releaseReadCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "UserStats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserBadge" (
    "id" TEXT NOT NULL,
    "badgeKey" "BadgeKey" NOT NULL,
    "earnedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT NOT NULL,

    CONSTRAINT "UserBadge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReleaseRead" (
    "id" TEXT NOT NULL,
    "releaseId" TEXT NOT NULL,
    "repo" TEXT NOT NULL,
    "readAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT NOT NULL,

    CONSTRAINT "ReleaseRead_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UserStats_userId_key" ON "UserStats"("userId");

-- CreateIndex
CREATE INDEX "UserStats_totalPoints_idx" ON "UserStats"("totalPoints");

-- CreateIndex
CREATE UNIQUE INDEX "UserBadge_userId_badgeKey_key" ON "UserBadge"("userId", "badgeKey");

-- CreateIndex
CREATE INDEX "UserBadge_userId_earnedAt_idx" ON "UserBadge"("userId", "earnedAt");

-- CreateIndex
CREATE INDEX "UserBadge_badgeKey_earnedAt_idx" ON "UserBadge"("badgeKey", "earnedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ReleaseRead_userId_releaseId_key" ON "ReleaseRead"("userId", "releaseId");

-- CreateIndex
CREATE INDEX "ReleaseRead_userId_readAt_idx" ON "ReleaseRead"("userId", "readAt");

-- CreateIndex
CREATE INDEX "ReleaseRead_releaseId_idx" ON "ReleaseRead"("releaseId");

-- AddForeignKey
ALTER TABLE "UserStats" ADD CONSTRAINT "UserStats_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserBadge" ADD CONSTRAINT "UserBadge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReleaseRead" ADD CONSTRAINT "ReleaseRead_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
