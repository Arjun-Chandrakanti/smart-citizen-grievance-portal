-- ============================================================
-- Safe Additive Migration: Account Status Management
-- Preserves all existing user records and permissions.
-- Run this in Supabase SQL Editor (non-destructive / idempotent).
-- ============================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_email_verified BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS account_status TEXT NOT NULL DEFAULT 'ACTIVE';

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS status_updated_at TIMESTAMPTZ;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS status_reason TEXT;

-- Ensure account_status CHECK constraint exists safely
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'profiles_account_status_check'
      AND conrelid = 'public.profiles'::regclass
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_account_status_check
      CHECK (account_status IN ('PENDING_VERIFICATION', 'EMAIL_VERIFIED', 'ACTIVE', 'REJECTED', 'SUSPENDED'));
  END IF;
END $$;

-- Sync legacy inactive rows cleanly without modifying already-active users
UPDATE public.profiles
SET account_status = 'SUSPENDED'
WHERE is_active = FALSE
  AND account_status = 'ACTIVE';

CREATE INDEX IF NOT EXISTS idx_profiles_account_status ON public.profiles(account_status);
