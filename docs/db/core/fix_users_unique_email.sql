-- Fix for Unique Email with Soft Delete
-- This allowing reusing emails of deleted users

SET search_path TO core, public;

-- 1. Remove the old unique constraint/index if it exists
-- The name might be users_email_key (as a constraint) or users_email_idx
ALTER TABLE core.users DROP CONSTRAINT IF EXISTS users_email_key;
DROP INDEX IF EXISTS core.users_email_key;
DROP INDEX IF EXISTS core.users_email_active_idx;

-- 2. Create a Partial Unique Index
-- This ensures email is unique ONLY among active users (status = true)
CREATE UNIQUE INDEX users_email_active_idx ON core.users (email) WHERE (status = true);
