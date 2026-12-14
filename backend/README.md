# TrustLink backend

Express + TypeScript (strict). Postgres via the `pg` driver directly — no ORM. Requires
[pgvector](https://github.com/pgvector/pgvector) on the database, which the first
migration enables.

## Setup

```
npm install
cp .env.example .env   # then fill in DATABASE_URL
```

`DATABASE_URL` must point at a database where the connecting user can run
`CREATE EXTENSION`.

## Running the migration

```
npm run migrate
```

This runs `src/db/migrate.ts`, which applies every `.sql` file in
`src/db/migrations/` — in filename order — that isn't already recorded in the
`schema_migrations` table it creates on first run. Each file runs inside its own
transaction, so a failed migration doesn't leave the schema half-applied.

To add a new migration, add a new `NNN_description.sql` file to
`src/db/migrations/` (numbered after the last one) and run `npm run migrate` again;
already-applied files are skipped.

`001_init.sql` enables the `vector` extension and creates the four core tables:
`businesses`, `requirements`, `quotations`, `ledger_entries`.

`002_auth.sql` adds `accounts` and `refresh_tokens`.

## Other scripts

```
npm run dev         # start the server with auto-reload (tsx watch)
npm run build        # compile to dist/
npm start            # run the compiled server
npm run typecheck     # tsc --noEmit
```

## The ledger

`src/lib/ledger.ts` is the only code path that writes to `ledger_entries`, and the
only place a hash is ever computed — nothing on the device computes a hash.
`appendLedgerEntry({ type, subjectId, payload })` canonicalises the payload
(recursively sorts object keys so identical data always serialises the same way),
hashes it together with the previous entry's hash via SHA-256, and inserts the new
row. Appends are serialized with a Postgres advisory lock so concurrent writers
can't fork the hash chain, and `previous_hash` is itself a foreign key back onto
`ledger_entries.hash`, so the database rejects an entry that doesn't chain to
something that already exists.

`ledger_entries` is append-only: there is no update or delete function in this
module, and none should be added anywhere else in the codebase.

## Auth

`src/routes/auth.ts`, mounted at `/auth`:

- `POST /auth/signup` — `{ email, password }`. Creates a bare account with no
  business attached (effectively `UNVERIFIED`) and logs it in: returns
  `{ id, email, businessStatus, accessToken, refreshToken, expiresIn }`.
- `POST /auth/login` — `{ email, password }`. Returns `{ accessToken, refreshToken,
  expiresIn }`.
- `POST /auth/refresh` — `{ refreshToken }`. Returns a new `{ accessToken,
  expiresIn }`.
- `POST /auth/logout` — `{ refreshToken }`. Revokes that refresh token.

**Web clients** send `X-TrustLink-Client: web` and never see the refresh token: signup and
login set it as an httpOnly cookie (`trustlink_refresh`, path `/auth`) and leave it out of
the response body, and refresh and logout read it from that cookie. Refresh returns 401
when there is no cookie. See `src/lib/session-transport.ts`, and `CORS_ORIGINS` and
`COOKIE_SAMESITE` in `.env.example` for deployment.

Passwords are hashed with bcrypt (`src/lib/passwords.ts`) — the plain password is
never stored. Access tokens are JWTs valid for 15 minutes. Refresh tokens are
random opaque strings valid for 7 days; only their SHA-256 hash is stored, in
`refresh_tokens`, so a token can be revoked (logout) or checked without ever
persisting it in plain text.

`src/middleware/auth.ts` exports two middlewares:

- `authenticate` — reads the `Authorization: Bearer <token>` header, verifies it,
  and attaches `req.accountId`, `req.businessId`, and `req.businessStatus` (looked
  up fresh from the database on every request, since verification can happen at
  any time).
- `requireVerifiedBusiness` — rejects with 403 unless `req.businessStatus ===
  'VERIFIED'`. Use after `authenticate` on routes that require it, such as posting
  a requirement or submitting a quotation.

### Business status lifecycle

An account is created with no business attached (`UNVERIFIED`). `POST /businesses`
creates the business from onboarding, links it to the calling account, and sets
`credibility_status` to `PENDING`. An admin then approves or rejects it (below).

### Admin review

The admin area is separate from the business app. An admin account has **no business and can
never get one** (migration 011 enforces it in the database too), and it can't post requirements,
submit quotations, upload documents, create a business or appear in the feed: every business
route turns admin accounts away with 403 (`authenticate` in `src/middleware/auth.ts`). In the
other direction, a business account can't sign in to the admin area or use `/admin`.

Admins sign in at `/admin/login` in the app (`POST /auth/admin/login`), never through the
business login, and land on the review queue at `/admin`. Failed admin sign-ins are limited to 10
per email per 15 minutes (in memory, per server instance).

There is no signup or route that makes an admin. Create one directly in the database, with a
brand-new email (one that already has a business account is refused):

```bash
npm run create-admin -- name@example.com
```

That generates a 24-character password and prints it once. It is not stored anywhere readable, so
save it then; if it is lost, delete the account (below) and create it again. To choose the
password yourself, set `ADMIN_PASSWORD` (12+ characters) for that one command. It runs against
whatever `DATABASE_URL` points at.

Or in SQL, with a bcrypt hash you made yourself (cost 12):

```bash
node -e "require('bcrypt').hash(process.argv[1], 12).then(console.log)" 'the-password'
```

```sql
INSERT INTO accounts (id, email, password_hash, is_admin)
VALUES (gen_random_uuid()::text, 'name@example.com', '<the hash>', true);
```

To remove admin access, delete the account (`DELETE FROM refresh_tokens WHERE account_id = '<id>';
DELETE FROM accounts WHERE id = '<id>';`). Existing sessions stop working at once, because the
role is read from the database on every request. Do not set `is_admin` on an account that
has a business: the database refuses it.

The admin app (`/admin`) has a sidebar: **Dashboard**, **Verification**, **Businesses**, and
**System settings** with **System health** and **AI status**.

Routes, all admin-only:

- `GET /admin/dashboard` — verification and account counts, request and quotation counts by
  status, recent decisions
- `GET /admin/businesses?status=PENDING|VERIFIED|REJECTED|EXPIRED|UNVERIFIED|ALL&q=name` — the
  queue (default `PENDING`, newest submission first) and, with `ALL`, the business directory
- `GET /admin/businesses/:id` — what the business entered, its documents' metadata, and which
  required documents are missing
- `GET /admin/businesses/:id/documents/:type` — the file itself
- `POST /admin/businesses/:id/approve` — `VERIFIED`, dated now, re-check due in 12 months
- `POST /admin/businesses/:id/reject` `{ reason }` — `REJECTED`, with the reason kept
- `GET /admin/system/health` — API uptime, database reachability and size, migrations applied,
  pgvector, and the release job's last run
- `GET /admin/system/ai` — the embeddings provider: whether a key is set (never the key), the
  model, how much of the data has an embedding, and the last success/failure
- `POST /admin/system/ai/test` — one real embedding call to prove the provider works (at most
  one every 5 seconds)

System health and AI call history describe the running server process, so they reset when it
restarts. Only a `PENDING` business can be decided (409 otherwise, so two admins can't both act).
Approval also refuses if a required document is missing. Who decided, and when, is kept in
`reviewed_by` / `reviewed_at`.

### Verification documents

Documents are for the verifying team only. The one place a file's content is served is
`GET /admin/businesses/:id/documents/:type`, to an admin, and only while the business is
`PENDING`: once it is approved or rejected that route answers 409. No other route returns
content — not to the owner, not on a profile — and `business_documents` is joined into no other
response. Responses are `no-store` with a restrictive CSP and `nosniff`.

The bytes are stored in Postgres, in `business_documents` (migration 005), because Neon
has no object storage. That is fine at this scale (10 MB cap, at most four per business);
if volume grows, move `content` to S3-compatible storage and keep this table's metadata.
Uploads by accounts that never finish onboarding are not cleaned up yet.

### Resubmission, audit log, ledger verification (migration 012)

**Resubmission.** A rejected business can replace its documents (`POST /businesses/documents`, allowed
only while it is `REJECTED`, only for types it needs) and then `POST /businesses/resubmit`. That moves
it back to `PENDING` with a new `submitted_at`. It refuses unless the business is rejected, every
required document is present, and at least one document was replaced since the rejection (a rule of
ours; drop the check in `routes/businesses.ts` if not wanted). `GET /businesses/me/verification` gives the
owner their rejection reason. A replaced file overwrites the earlier one; the earlier *reason* is kept,
the earlier *file* is not.

**Audit log.** `admin_audit_log` gets one row per approval or rejection, written in the same
transaction as the decision, with the admin's id and email, the business, the outcome and, for a
rejection, the reason. Triggers refuse UPDATE, DELETE and TRUNCATE on it, and on `business_submissions`
(one row per submission: `INITIAL` or `RESUBMISSION`). Rows with `backfilled = true` were rebuilt from the
business's decision columns when the table was introduced. A database owner can still drop a trigger;
this stops the application and accidents, not a determined DBA. `GET /admin/audit` lists them newest
first, filterable by `admin` and `outcome`. A rejected business's earlier reasons appear on the admin
review screen (`rejections`).

**Ledger verification.** `ledger_entries.payload` now stores the canonical text each hash was computed
from. `GET /admin/ledger/verify` (`lib/ledger-verify.ts`) walks the chain and, for every entry, checks
the link to the previous entry and recomputes the hash from the stored payload instead of trusting the
stored hash. Entries written before the migration have no payload: only their link is checked, except
quotation submitted/withdrawn entries, which are rebuilt from the quotation rows. It reports total,
sequence range, and each break with the entries it puts in doubt. It cannot detect removal of the newest
entries or a rewrite of an entry and everything after it. Skipped sequence numbers are normal (rolled-back
inserts). There is no repair route.

**Dashboard metrics.** `GET /admin/dashboard/metrics?days=` computes the dashboard's charts and figures
from rows (UTC days, no estimates). **System status.** `GET /admin/system/health` also reports pending
migrations (files on disk not in `schema_migrations`), whether the release job has stalled (no run in 90 s),
and the embeddings state (OFF / WORKING / FAILING / UNTESTED).

## Core routes

All of the below sit behind `authenticate`; routes marked (verified) also require
`requireVerifiedBusiness`.

- `POST /businesses` — creates the business from onboarding and links it to the
  calling account (`PENDING`). 409 if the account already has one. Writes no
  ledger entry — the ledger only records marketplace activity, not account
  administration.
- `GET /businesses/draft` and `PATCH /businesses/draft` — the onboarding draft. PATCH takes
  `{ step?, data? }` and merges `data` into what's stored, so each call sends only what changed
  (allowed keys: signupIntent, city, province, serviceAreas, registeredName, businessType,
  category, contactPerson, contactMobile, capabilities). GET returns `{ step, data, updatedAt }`,
  or `null` when nothing is saved. Deleted when `POST /businesses` succeeds.
- `POST /businesses/documents?type=&filename=` — upload one verification document
  (`DTI`, `SEC`, `CDA`, `BIR` or `MAYORS_PERMIT`) from onboarding. The body is the file itself,
  sent with its own `Content-Type` (PDF, JPEG, PNG, WebP or HEIC), at most 10 MB; the bytes
  are checked against the claimed type. Replaces an earlier upload of the same type.
  `GET /businesses/documents` lists what's uploaded (metadata only) and
  `DELETE /businesses/documents/:type` removes one before submitting. After
  `POST /businesses` they are final. `POST /businesses` itself returns 400 unless the
  required ones are there: DTI for a sole proprietorship, SEC for a partnership or corporation, CDA for a cooperative, plus BIR.
- `POST /requirements` (verified) — creates and publishes a requirement in one
  step: sets `status = OPEN`, stamps `published_at`, and appends a
  `REQUIREMENT_PUBLISHED` ledger entry.
- `GET /requirements` — the feed: open requirements only, ordered by closing
  time, excluding the caller's own.
- `GET /requirements/mine` — the caller's own requirements, newest first. Quotation
  counts only, never contents.
- `GET /requirements/saved` — what the caller has bookmarked, most recently saved first
  (closed ones included). `PUT /requirements/:ref/save` and `DELETE /requirements/:ref/save`
  add and remove a bookmark; both are safe to repeat. Private to the saving business.
- `GET /requirements/closed` — other buyers' requirements that closed in the last 7 days
  (at most 10), most recent first.
- `GET /requirements/:ref` — one requirement. Quotation contents are included
  only when the caller owns it and its closing time has passed; otherwise the
  response carries `quotationCount` only — enforced by never constructing the
  quotations query outside that branch, not by filtering the response.
- `POST /quotations` (verified) — submits a sealed quotation against an `OPEN`,
  not-yet-closed requirement. Canonicalises the payload, appends a
  `QUOTATION_SUBMITTED` ledger entry, and returns `{ ref, submittedAt,
  hashTruncated, sequence }`.
- `POST /quotations/:ref/withdraw` — only while `SUBMITTED`, and only by the
  submitting business. Appends a `QUOTATION_WITHDRAWN` entry and updates the row
  in place; the original row is never deleted.
- `GET /quotations/mine` — the caller's own quotations, in full.

Activity counts on a business (requirements posted, quotations submitted, and so on) are
counted from the rows on every read. On other businesses, quotations that are still sealed
are left out, so a buyer can't tell from a changing count who quoted on their requirement;
`GET /me` includes them.
