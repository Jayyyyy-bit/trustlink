-- 009_cda_document_type.sql
-- A cooperative registers with the CDA, not the SEC, so its registration certificate needs
-- its own document type. Widen the CHECK from 005 to allow it. No existing row is affected.

ALTER TABLE business_documents DROP CONSTRAINT business_documents_document_type_check;
ALTER TABLE business_documents ADD CONSTRAINT business_documents_document_type_check
  CHECK (document_type IN ('DTI', 'SEC', 'CDA', 'BIR', 'MAYORS_PERMIT'));
