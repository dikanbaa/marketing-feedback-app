CREATE TABLE "PlatformGithubRepo" (
    "id" TEXT NOT NULL,
    "owner" TEXT NOT NULL,
    "repo" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "platformId" TEXT NOT NULL,
    CONSTRAINT "PlatformGithubRepo_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "FeedbackGithubIssue" (
    "id" TEXT NOT NULL,
    "githubIssueNumber" INTEGER NOT NULL,
    "githubIssueUrl" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "feedbackId" TEXT NOT NULL,
    "platformGithubRepoId" TEXT NOT NULL,
    CONSTRAINT "FeedbackGithubIssue_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PlatformGithubRepo_platformId_owner_repo_key" ON "PlatformGithubRepo"("platformId", "owner", "repo");
CREATE UNIQUE INDEX "FeedbackGithubIssue_feedbackId_platformGithubRepoId_key" ON "FeedbackGithubIssue"("feedbackId", "platformGithubRepoId");

CREATE INDEX "PlatformGithubRepo_platformId_idx" ON "PlatformGithubRepo"("platformId");
CREATE INDEX "FeedbackGithubIssue_feedbackId_idx" ON "FeedbackGithubIssue"("feedbackId");
CREATE INDEX "FeedbackGithubIssue_platformGithubRepoId_idx" ON "FeedbackGithubIssue"("platformGithubRepoId");

ALTER TABLE "PlatformGithubRepo" ADD CONSTRAINT "PlatformGithubRepo_platformId_fkey" FOREIGN KEY ("platformId") REFERENCES "Platform"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FeedbackGithubIssue" ADD CONSTRAINT "FeedbackGithubIssue_feedbackId_fkey" FOREIGN KEY ("feedbackId") REFERENCES "Feedback"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FeedbackGithubIssue" ADD CONSTRAINT "FeedbackGithubIssue_platformGithubRepoId_fkey" FOREIGN KEY ("platformGithubRepoId") REFERENCES "PlatformGithubRepo"("id") ON DELETE CASCADE ON UPDATE CASCADE;
