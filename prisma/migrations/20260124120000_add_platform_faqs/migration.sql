-- CreateTable
CREATE TABLE "PlatformFaq" (
    "id" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "platformId" TEXT NOT NULL,

    CONSTRAINT "PlatformFaq_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PlatformFaq_platformId_position_idx" ON "PlatformFaq"("platformId", "position");

-- CreateIndex
CREATE INDEX "PlatformFaq_platformId_createdAt_idx" ON "PlatformFaq"("platformId", "createdAt");

-- AddForeignKey
ALTER TABLE "PlatformFaq" ADD CONSTRAINT "PlatformFaq_platformId_fkey" FOREIGN KEY ("platformId") REFERENCES "Platform"("id") ON DELETE CASCADE ON UPDATE CASCADE;
