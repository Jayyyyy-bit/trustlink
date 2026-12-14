-- 012_audit_resubmission_ledger_payload.sql
--
-- 1. ledger_entries.payload  the exact canonical text that was hashed for the entry. Until now only
--    the hash was kept, so the ledger could not be re-verified from itself. Entries written before
--    this migration have no payload (NULL); the verifier says so rather than guessing.
--
-- 2. admin_audit_log         every admin decision (approve / reject): who, when, which business, the
--    outcome and, for a rejection, the reason. Append-only, enforced by triggers: UPDATE, DELETE and
--    TRUNCATE all raise. Admin name and business name are copied in so the record stays readable
--    if either is renamed later.
--
-- 3. business_submissions    every time a business was submitted for review: the first time, and each
--    resubmission after a rejection. Append-only. This is what keeps the earlier rejection in the
--    record when a business goes back to PENDING: nothing is overwritten, there is a new row.

ALTER TABLE ledger_entries ADD COLUMN payload TEXT;

CREATE OR REPLACE FUNCTION forbid_change() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION '% is append-only: % is not allowed', TG_TABLE_NAME, TG_OP;
END;
$$ LANGUAGE plpgsql;

-- ─── admin_audit_log ───────────────────────────────────────────────────────
CREATE TABLE admin_audit_log (
  id             TEXT PRIMARY KEY,
  sequence       SERIAL UNIQUE,
  admin_id       TEXT NOT NULL REFERENCES accounts(id),
  admin_email    TEXT NOT NULL,
  business_id    TEXT NOT NULL REFERENCES businesses(id),
  business_name  TEXT NOT NULL,
  outcome        TEXT NOT NULL CHECK (outcome IN ('APPROVED', 'REJECTED')),
  reason         TEXT,
  -- Rows rebuilt from the decision columns on businesses when this table was introduced.
  backfilled     BOOLEAN NOT NULL DEFAULT false,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- A rejection always carries its reason; an approval never does.
  CONSTRAINT admin_audit_reason_matches_outcome CHECK ((outcome = 'REJECTED') = (reason IS NOT NULL))
);

CREATE INDEX admin_audit_log_created_idx ON admin_audit_log (sequence DESC);
CREATE INDEX admin_audit_log_business_idx ON admin_audit_log (business_id, sequence DESC);

CREATE TRIGGER admin_audit_log_no_update_delete BEFORE UPDATE OR DELETE ON admin_audit_log
  FOR EACH ROW EXECUTE FUNCTION forbid_change();
CREATE TRIGGER admin_audit_log_no_truncate BEFORE TRUNCATE ON admin_audit_log
  FOR EACH STATEMENT EXECUTE FUNCTION forbid_change();

-- Decisions made before this table existed: only the latest decision per business survives on
-- the business row (and an approval that later expired is not recoverable), so that is what is
-- backfilled. Marked `backfilled` so nobody mistakes them for contemporaneous records.
INSERT INTO admin_audit_log (id, admin_id, admin_email, business_id, business_name, outcome, reason, backfilled, created_at)
SELECT gen_random_uuid()::text, b.reviewed_by, a.email, b.id, b.registered_name,
       CASE b.credibility_status WHEN 'VERIFIED' THEN 'APPROVED' ELSE 'REJECTED' END,
       CASE b.credibility_status WHEN 'REJECTED' THEN COALESCE(b.credibility_rejection_reason, '(reason not recorded)') END,
       true, b.reviewed_at
FROM businesses b JOIN accounts a ON a.id = b.reviewed_by
WHERE b.reviewed_at IS NOT NULL AND b.credibility_status IN ('VERIFIED', 'REJECTED')
ORDER BY b.reviewed_at;

-- ─── business_submissions ──────────────────────────────────────────────────
CREATE TABLE business_submissions (
  id            TEXT PRIMARY KEY,
  business_id   TEXT NOT NULL REFERENCES businesses(id),
  kind          TEXT NOT NULL CHECK (kind IN ('INITIAL', 'RESUBMISSION')),
  submitted_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX business_submissions_business_idx ON business_submissions (business_id, submitted_at);
CREATE INDEX business_submissions_day_idx ON business_submissions (submitted_at);

CREATE TRIGGER business_submissions_no_update_delete BEFORE UPDATE OR DELETE ON business_submissions
  FOR EACH ROW EXECUTE FUNCTION forbid_change();
CREATE TRIGGER business_submissions_no_truncate BEFORE TRUNCATE ON business_submissions
  FOR EACH STATEMENT EXECUTE FUNCTION forbid_change();

-- Every business that has been submitted so far was submitted once, at businesses.submitted_at.
INSERT INTO business_submissions (id, business_id, kind, submitted_at)
SELECT gen_random_uuid()::text, id, 'INITIAL', submitted_at FROM businesses
WHERE credibility_status <> 'UNVERIFIED';
