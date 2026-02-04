-- Add optional comment relation for screenshots
ALTER TABLE "Screenshot" ADD COLUMN "commentId" TEXT;

CREATE INDEX "Screenshot_commentId_idx" ON "Screenshot"("commentId");

ALTER TABLE "Screenshot"
ADD CONSTRAINT "Screenshot_commentId_fkey"
FOREIGN KEY ("commentId")
REFERENCES "Comment"("id")
ON DELETE CASCADE
ON UPDATE CASCADE;
