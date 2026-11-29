-- =============================================================================
-- Migration 003: Tracking Links & Automatic Student Enrollment
-- Adds secure tracking link columns to public.certifications.
-- =============================================================================

ALTER TABLE public.certifications
  ADD COLUMN IF NOT EXISTS tracking_token TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS tracking_active BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS tracking_created_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_certifications_tracking_token
  ON public.certifications(tracking_token)
  WHERE tracking_token IS NOT NULL;
