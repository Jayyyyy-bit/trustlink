-- 011_admin_separation.sql
-- An admin account is not a business account. It has no business and can never get one.
--
-- Any account that currently has both keeps its business and loses the admin flag: the
-- business is the thing that can't be thrown away, and a separate admin account is created
-- for the reviewer (`npm run create-admin`, see backend/README.md).
--
-- The CHECK makes the rule hold in the database itself, whatever route or script writes to it:
-- an admin can't be given a business, and a business owner can't be made an admin.

UPDATE accounts SET is_admin = false WHERE is_admin AND business_id IS NOT NULL;

ALTER TABLE accounts ADD CONSTRAINT accounts_admin_has_no_business
  CHECK (NOT (is_admin AND business_id IS NOT NULL));
