-- Allow Personal Access Tokens to have no expiry.
-- This is a deliberate weakening of the prior "tokens always expire within 90 days"
-- policy, requested to support long-lived integration tokens. Revocation remains the
-- primary control: the auth path filters by `revokedAt = NULL` AND
-- (`expiresAt` IS NULL OR `expiresAt` > now()).
ALTER TABLE "PersonalAccessToken" ALTER COLUMN "expiresAt" DROP NOT NULL;
