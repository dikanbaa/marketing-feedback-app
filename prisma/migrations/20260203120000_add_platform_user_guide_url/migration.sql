-- Add user guide URL to platforms
ALTER TABLE "Platform" ADD COLUMN IF NOT EXISTS "userGuideUrl" TEXT;
