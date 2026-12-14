-- 005_business_documents.sql
-- Verification documents uploaded during onboarding (DTI, SEC or CDA certificate, BIR
-- certificate, optional Mayor's permit). Seen only by the verifying team: no route
-- returns `content`, and nothing here joins into any business or requirement response.
--
-- The file bytes live in this table (Neon is plain Postgres and has no object storage).
-- Upload happens before the business exists, so a row belongs to an account first and is
-- attached to the business when POST /businesses succeeds. One row per account and type:
-- uploading the same type again replaces it.

CREATE TABLE business_documents (
  id             TEXT PRIMARY KEY,
  account_id     TEXT NOT NULL REFERENCES accounts(id),
  business_id    TEXT REFERENCES businesses(id),
  document_type  TEXT NOT NULL CHECK (document_type IN ('DTI', 'SEC', 'BIR', 'MAYORS_PERMIT')),
  filename       TEXT NOT NULL,
  mime_type      TEXT NOT NULL
                   CHECK (mime_type IN ('application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif')),
  size_bytes     INTEGER NOT NULL CHECK (size_bytes BETWEEN 1 AND 10485760),
  sha256         TEXT NOT NULL,
  content        BYTEA NOT NULL,
  uploaded_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (account_id, document_type)
);

CREATE INDEX business_documents_business_id_idx ON business_documents(business_id);
