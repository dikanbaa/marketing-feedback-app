-- CreateEnum
CREATE TYPE "McpAuditOutcome" AS ENUM ('SUCCESS', 'DENIED_AUTH', 'DENIED_SCOPE', 'DENIED_RATE', 'INVALID_INPUT', 'DOWNSTREAM_ERROR');

-- CreateTable
CREATE TABLE "PersonalAccessToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "prefix" TEXT NOT NULL,
    "last4" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "scopes" TEXT[],
    "lastUsedAt" TIMESTAMP(3),
    "lastUsedIp" TEXT,
    "lastUsedUserAgent" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PersonalAccessToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "McpAuditLog" (
    "id" TEXT NOT NULL,
    "tokenId" TEXT,
    "userId" TEXT NOT NULL,
    "toolName" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "outcome" "McpAuditOutcome" NOT NULL,
    "errorCode" TEXT,
    "latencyMs" INTEGER NOT NULL,
    "ipPrefix" TEXT NOT NULL,
    "userAgentPrefix" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "McpAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PersonalAccessToken_tokenHash_key" ON "PersonalAccessToken"("tokenHash");

-- CreateIndex
CREATE INDEX "PersonalAccessToken_userId_idx" ON "PersonalAccessToken"("userId");

-- CreateIndex
CREATE INDEX "PersonalAccessToken_prefix_idx" ON "PersonalAccessToken"("prefix");

-- CreateIndex
CREATE INDEX "PersonalAccessToken_revokedAt_expiresAt_idx" ON "PersonalAccessToken"("revokedAt", "expiresAt");

-- CreateIndex
CREATE INDEX "McpAuditLog_userId_createdAt_idx" ON "McpAuditLog"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "McpAuditLog_tokenId_createdAt_idx" ON "McpAuditLog"("tokenId", "createdAt");

-- CreateIndex
CREATE INDEX "McpAuditLog_toolName_outcome_createdAt_idx" ON "McpAuditLog"("toolName", "outcome", "createdAt");

-- AddForeignKey
ALTER TABLE "PersonalAccessToken" ADD CONSTRAINT "PersonalAccessToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "McpAuditLog" ADD CONSTRAINT "McpAuditLog_tokenId_fkey" FOREIGN KEY ("tokenId") REFERENCES "PersonalAccessToken"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "McpAuditLog" ADD CONSTRAINT "McpAuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
