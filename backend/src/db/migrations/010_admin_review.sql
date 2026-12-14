-- 010_admin_review.sql
-- Admin verification review.
--   accounts.is_admin      a role on the account. There is no route that sets it: the first admin
--                          is set directly in the database (see backend/README.md).
--   businesses.submitted_at when onboarding was submitted: the review queue is newest-first on it.
--                          Businesses that already exist get the time this migration ran.
--   businesses.credibility_rejection_reason / reviewed_at / reviewed_by
--                          what an admin decided, and who. The reason is cleared on approval.

ALTER TABLE accounts ADD COLUMN is_admin BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE businesses
  ADD COLUMN submitted_at                   TIMESTAMPTZ NOT NULL DEFAULT now(),
  ADD COLUMN credibility_rejection_reason   TEXT,
  ADD COLUMN reviewed_at                    TIMESTAMPTZ,
  ADD COLUMN reviewed_by                    TEXT REFERENCES accounts(id);

CREATE INDEX businesses_status_submitted_idx ON businesses (credibility_status, submitted_at DESC);
