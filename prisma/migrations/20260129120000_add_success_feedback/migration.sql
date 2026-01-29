-- Add success feedback type and subtype enum
ALTER TYPE "FeedbackType" ADD VALUE IF NOT EXISTS 'SUCCESS';

DO $$ BEGIN
  CREATE TYPE "SuccessSubtype" AS ENUM ('SUCCESS_STORY', 'TIME_SAVED', 'BEST_FEATURE', 'TIPS', 'OTHER');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

ALTER TABLE "Feedback" ADD COLUMN IF NOT EXISTS "successSubtype" "SuccessSubtype";
