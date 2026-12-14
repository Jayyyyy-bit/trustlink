-- 007_onboarding_drafts.sql
-- Partial onboarding state, saved as the user goes so a reload or a dropped connection puts
-- them back where they were. One row per account; created by the first PATCH /businesses/draft
-- and deleted in the same transaction that POST /businesses creates the business.
--
-- `data` holds only the fields the user has filled in so far, as JSON, so it carries no
-- schema of its own: the route (src/routes/draft.ts) decides which keys are allowed. It is
-- never read by anything but that route.

CREATE TABLE onboarding_drafts (
  account_id  TEXT PRIMARY KEY REFERENCES accounts(id),
  step        TEXT NOT NULL CHECK (step IN ('LOCATION', 'BUSINESS', 'CREDENTIALS')),
  data        JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
