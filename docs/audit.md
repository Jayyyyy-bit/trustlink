# Audit: `theirs/trustlink-updates` vs `origin/main`

Facts only. Nothing was merged.

| | Ours | Theirs |
|---|---|---|
| Ref | `origin/main` @ `6f52a2b` (2026-09-21) | `theirs/trustlink-updates` @ `c3699ca` (2026-10-29) |
| Commits | 27 | 71 |
| Remote | `Jayyyyy-bit/trustlink` | `tanssscutie/Capstone` |

**Which of their branches was audited.** `theirs/trustlink-updates` contains all of `theirs/main` (`fb71ca9`, 2026-09-23) plus 68 newer commits (0 behind, 68 ahead). It is the more recent branch. It shares no commit history with `origin/main` (`git merge-base` finds no common ancestor).

**Stacks.**

| | Ours | Theirs |
|---|---|---|
| Backend | Express + TypeScript, `pg` driver, no ORM | FastAPI + SQLModel (Python), `pymysql` |
| Frontend | Expo / expo-router (React Native) | Expo / expo-router (React Native) |
| Tests | none in `backend/` | 49 test files in `backend/tests/` (run on in-memory SQLite) |

---

## 1. Screens and backend routes

### Screens (`frontend/app/`)

| Route file | Ours | Theirs |
|---|---|---|
| `_layout.tsx` | ✓ | ✓ |
| `index.tsx` | ✓ | ✓ |
| `home.tsx` | ✓ | ✓ |
| `onboarding.tsx` | ✓ | ✓ |
| `post-requirement.tsx` | ✓ | ✓ |
| `requirement.tsx` | ✓ | ✓ |
| `submit-quotation.tsx` | ✓ | ✓ |
| `quotations.tsx` | ✓ | ✓ |
| `business.tsx` | ✓ | — (theirs has `business-profile.tsx`) |
| `business-profile.tsx` | — | ✓ |
| `+not-found.tsx`, `_sitemap.tsx` | — | ✓ |
| `login.tsx`, `auth-callback.tsx`, `complete-profile.tsx` | — (ours: `features/auth/AuthModal.tsx`, no route) | ✓ |
| `account.tsx`, `settings.tsx` | — | ✓ |
| `alerts.tsx` | — (ours has an empty `features/alerts/`) | ✓ |
| `messages.tsx` | — | ✓ |
| `ledger.tsx` | — | ✓ |
| `requirements.tsx` (My Requirements) | — | ✓ |
| `saved.tsx` | — | ✓ |
| `reports.tsx`, `my-reports.tsx` | — | ✓ |
| `verification-status.tsx` | — | ✓ |
| `add-permit.tsx` | — | ✓ |
| `help.tsx`, `privacy.tsx` | — | ✓ |
| Admin area `x~7Qz_k9-Ra/`: `index`, `login`, `api`, `audit`, `businesses`, `change-requests`, `data`, `documents`, `reports`, `requirements`, `rules`, `settings`, `team` | — | ✓ (13 files) |

- Only in ours: `business.tsx`.
- Only in theirs: 19 top-level route files, plus the 13-file admin area.
- In both: 8 route files.

Feature folders: theirs keeps one large file per feature (for example `features/requirement-detail/RequirementDetail.tsx`). The `components/`, `mock.ts`, `format.ts`, `sharedStyles.ts` and skeleton files under each of our feature folders do not exist in theirs. Theirs adds `features/account`, `add-permit`, `help`, `ledger`, `legal`, `messages`, `my-requirements`, `reports`, `saved`, `settings` and `verification`.

### Backend routes

Ours mounts routes at `/auth`, `/me`, `/businesses`, `/requirements` and `/quotations` (`backend/src/app.ts`). Theirs mounts `/auth`, `/requirements`, `/business`, `/notifications`, `/messages` and `/meta` (`backend/app/api/api.py`), with every admin route under `/business/admin/...` or `/requirements/admin/...`. Ours identifies requirements by `ref` (`/requirements/:ref`); theirs uses a numeric id (`/requirements/{requirement_id}`).

**Our 14 routes, with the closest route in theirs by name and purpose:**

| Ours | Theirs |
|---|---|
| `POST /auth/signup` | `POST /auth/register` |
| `POST /auth/login` | `POST /auth/login` |
| `POST /auth/refresh` | **none** |
| `POST /auth/logout` | **none** |
| `GET /me` | `GET /auth/me` |
| `POST /businesses` | `POST /business/onboarding` |
| `PATCH /businesses/me` | `PUT /business/profile/details` |
| `GET /businesses/:id` | `GET /business/{business_id}/profile` |
| `POST /requirements` | `POST /requirements` |
| `GET /requirements` | `GET /requirements` |
| `GET /requirements/:ref` | `GET /requirements/{requirement_id}` |
| `POST /quotations` | `POST /requirements/{requirement_id}/quotations` |
| `POST /quotations/:ref/withdraw` | `POST /requirements/{requirement_id}/quotations/withdraw` |
| `GET /quotations/mine` | `GET /requirements/mine/quotations` |

Both have a background release job: ours is `backend/src/jobs/release.ts`, theirs is `backend/app/services/release_scheduler.py`.

**Missing from theirs:** token refresh and logout. Theirs issues a single token, which the web client keeps in `localStorage` (see §6).

**Missing from ours.** Theirs has 146 route decorators in total. Grouped:

- **Auth / account (17):** email OTP verify and resend, Google OAuth login and callback, complete-profile, password change, forgot and reset, email change, mobile number, theme, notification preferences.
- **Business (27 non-admin):** document upload, extract and check-selfie, submit-for-verification, verification-status, dashboard-stats, change-requests, profile visibility, details and media (avatar, cover), portfolio and completed work, business reports, search.
- **Requirements (49 non-admin):** closing-soon, `mine`, saved, save and unsave, suggest-category, document-check, detail-draft, attachments and their file downloads, extend, site-notes, cancel, quotation-draft (AI), quotation attachments, withdrawal-preview, the quotations list, ledger, award / award accept / award decline, shortlist and unshortlist, document requests (request, cancel, upload, file), fulfillment, closeout (propose, respond, withdraw), delivery (propose, respond, withdraw), close-without-award, and clarification questions and answers.
- **Messages (6):** threads, messages, read receipts, attachments.
- **Notifications (3).**
- **Meta (7):** categories, attributes, rules, valid-ids, banner, NCR addresses, suggest-attribute.
- **Admin (37):** library, notes, datasets, team, platform rules, audit log and CSV, super-overview, backups, CSV export, users lift, reports review, change-requests review, flagged businesses, businesses, stats, documents, system-status, verification review, all requirements, withdrawal proof.

---

## 2. `lib/types` divergence (`frontend/lib/types/index.ts`)

**No field was renamed.** Every field name in our types file appears with the same spelling in theirs. Their backend uses different snake_case names on the wire (for example `closes_at`, `total_price`, `delivery_lead_time`, `validity_period`, `notes`), and `frontend/lib/api/mappers.ts` translates them into these types.

### Different state unions

| Union | Ours | Theirs |
|---|---|---|
| `RequirementStatus` | DRAFT, OPEN, CLOSED, AWARDED, CLOSED_NO_AWARD, CANCELLED | adds **AWARD_PENDING**, **INSUFFICIENT_QUOTATIONS** |
| `QuotationStatus` | SUBMITTED, RELEASED, SHORTLISTED, AWARDED, NOT_SELECTED, WITHDRAWN | adds **AWARD_PENDING** |
| `LedgerEntryType` | 5 values | 25 values. Adds REQUIREMENT_CANCELLED, AWARD_NOTICE_SENT, AWARD_DECLINED, CLOSED_NO_AWARD_RECORDED, DOCUMENT_REQUESTED, DOCUMENT_SUBMITTED, AUTO_EXTENDED, ARCHIVED_INSUFFICIENT, CLOSEOUT_PROPOSED, CLOSEOUT_CONFIRMED, CLOSEOUT_REJECTED, CLOSEOUT_WITHDRAWN, FULFILLMENT_UPDATED, ORDER_RECEIVED, ORDER_AUTO_CONFIRMED, ORDER_UNCONFIRMED, DELIVERY_DATE_PROPOSED, DELIVERY_DATE_CONFIRMED, DELIVERY_DATE_DECLINED, DELIVERY_DATE_WITHDRAWN |
| `AlertType` | REQUIREMENT_CLOSING, QUOTATION_RECEIVED, DECISION, VERIFICATION | **removes QUOTATION_RECEIVED**. Adds REQUIREMENT_RELEASED, REQUIREMENT_CANCELLED, CLOSED_NO_AWARD, TIER_UPGRADE, DOCUMENT_FLAGGED, MESSAGE_RECEIVED, QUESTION_ASKED, QUESTION_ANSWERED, REQUIREMENT_MATCH (12 values; the comment above it says "11 system events") |
| `RequirementDetailState`, `QuotationSubmissionState`, `OnboardingStep`, `PostRequirementState` | — | identical |

Their `frontend/lib/api/mappers.ts` maps their backend's `voided` quotation status to `WITHDRAWN`, with the comment "frontend has no separate VOIDED".

### Missing from theirs (present in ours)

- `Requirement.matchReason`
- `BusinessProfileState`
- `SignupIntent`
- `AuthMode`

### Added in theirs (absent from ours)

- **New types:** `AccountRole`, `QuotationLineItem`, `QuotationSpecResponse`, `DocumentRequestStatus`, `DocumentRequest`, `CloseoutOutcome`, `CloseoutState`, `CloseoutProposal`, `TransactionCloseout`, `ClarificationQuestion`.
- **`Business`:** `role`, `description`.
- **`SpecRow`:** `attributeId?`, `normalizedValue?`, `normalizedUnit?`.
- **`Attachment`:** `documentLabel` (required).
- **`Requirement`:** `itemCode?`, `itemName?`, `strictBudget?`, `requiredDocuments`, `releasedAt`, `autoExtendedAt?`, `awardResponseDeadline`, `isSaved`.
- **`Quotation`:** `lineItems`, `specResponses`, `overBudgetReason?`, `progress?`.
- **`LedgerEntry`:** `actorName`.
- **`Alert`:** `relatedRequirementId`.
- **`Message`:** `isSystem`, `attachment`. Our `Message` doc comment reads "Plain text only — no attachments. Documents belong to the quotation, not the thread." Theirs reads "Text and/or one attached file".

---

## 3. Quotation contents reaching a sealed state or a non-owner

All paths below are in `theirs/trustlink-updates`.

### 3a. Voided (never-released) quotations go to the buyer and to admins

When a buyer cancels an open requirement, every sealed quotation is set to `voided` and the requirement becomes `cancelled`. `backend/app/services/requirement_service.py`:

```python
635:             actives = repo.list_active_quotations(session, requirement_id)
636:             for q in actives:
637:                 q.status = "voided"
638:                 repo.update_quotation(session, q)
640:             req.status = "cancelled"
```

When a requirement is archived for having too few quotations, the same thing happens. The docstring says no price is revealed:

```python
1101:     def _archive_insufficient(self, session: Session, req: Requirement, active: list) -> None:
1102:         """Still short after the extension: archived, every quotation voided
1103:         unopened — no price is ever revealed."""
1105:         for q in active:
1106:             q.status = "voided"
1107:             repo.update_quotation(session, q)
1108:         req.status = "insufficient_quotations"
```

`list_quotations_view` returns only a count when the status is exactly `"open"`. Any other status, including `cancelled` and `insufficient_quotations`, returns every quotation row:

```python
1210:             if req.status == "open":
1211:                 count = repo.count_active_quotations(session, requirement_id)
1212:                 return RequirementQuotationsView(requirement_status="open", sealed_count=count)
1213:
1214:             rows = repo.list_all_quotations_for_requirement(session, requirement_id)
```

The repository function does not filter by status. `backend/app/repositories/requirement_repository.py`:

```python
141: def list_all_quotations_for_requirement(session: Session, requirement_id: int) -> List[Quotation]:
142:     """Full history — released, withdrawn, voided — used for the
143:     post-release comparison view. Nothing is ever deleted."""
144:     statement = (
145:         select(Quotation)
146:         .where(Quotation.requirement_id == requirement_id)
```

Each row in the response carries the full contents (`requirement_service.py`):

```python
1234:                    total_price=q.total_price,
1235:                    line_items=[LineItem(**li) for li in json.loads(q.line_items)] if q.line_items else [],
1236:                    delivery_lead_time=q.delivery_lead_time,
1237:                    payment_terms=q.payment_terms,
1238:                    validity_period=q.validity_period,
1239:                    notes=q.notes,
1240:                    over_budget_reason=q.over_budget_reason,
1241:                    spec_responses=self._spec_responses_out(q),
```

The buyer's screen requests this list whenever the status is not `OPEN`, so it also does so for cancelled and archived requirements. `frontend/app/requirement.tsx`:

```tsx
117:       if (owner) {
118:         if (mapped.status === 'OPEN') {
119:           setReleasedQuotations([]);
120:           setRespondents({});
121:         } else {
122:           const view = await requirementsApi.listQuotations(numericId);
```

The tests in `backend/tests/test_quotation_visibility.py` cover the open (count-only), released, competitor and unrelated-business cases. None covers a cancelled or `insufficient_quotations` requirement.

### 3b. Withdrawn quotations are included in the buyer's released view

The same `list_all_quotations_for_requirement` call (line 1214) also returns quotations that were withdrawn while still sealed. They come back with the content fields above (lines 1234–1241), and `_owner_view_status` returns their row status unchanged:

```python
1316:        if q.status != "released":
1317:            return q.status
```

### 3c. Admins (not the requirement's owner) can read quotation contents

The quotations list (`requirement_service.py`):

```python
1205:             if req.owner_id != viewer_id:
1206:                 viewer = session.get(User, viewer_id)
1207:                 if not (viewer and viewer.is_admin):
1208:                     raise NotOwner()
```

Quotation attachment downloads. Admins count as the buyer's side here, and the file is served once the quotation is `released`:

```python
910:             if quotation.business_id != viewer_id:
911:                 viewer = session.get(User, viewer_id)
912:                 is_buyer_side = req.owner_id == viewer_id or bool(viewer and viewer.is_admin)
913:                 if not is_buyer_side:
914:                     raise NotOwner()
915:                 if quotation.status != "released":
916:                     raise RequirementNotReleased()
```

Together with 3a, an admin also receives the contents of voided quotations on cancelled and archived requirements. The attachment files themselves stay blocked for voided quotations, because of line 915.

### 3d. A seller's own quotation prices are sent to Gemini, including sealed ones

`backend/app/services/quotation_draft_service.py` loads the seller's past quotations without filtering by status:

```python
109:    rows = session.exec(
110:        select(Quotation, Requirement)
111:        .where(Quotation.business_id == business_id)
112:        .where(Quotation.requirement_id == Requirement.id)
113:        .where(Quotation.requirement_id != req.id)
```

`total_price` and `line_items` from those rows are placed into the prompt and sent to Google Gemini:

```python
229:        f"Their own recent quotations: {json.dumps(past, ensure_ascii=False) if past else '(none yet)'}\n\n"
253:            response = client.models.generate_content(
```

### Paths checked and found closed

- While a requirement is `open`, the buyer gets a count only (lines 1210–1212 above).
- A competing respondent or an unrelated business gets `NotOwner` from the quotations list (lines 1205–1208).
- Ledger: while the requirement is open, the owner sees no entries. Every other viewer sees only entries they acted on.
  ```python
  1281:             if req.owner_id == viewer_id:
  1282:                 visible = [] if req.status == "open" else all_entries
  1284:                 visible = [e for e in all_entries if e.actor_id == viewer_id]
  ```
- Submitting a quotation sends the buyer no notification (comment at `requirement_service.py:789`). `QUOTATION_RECEIVED` was removed from `AlertType`.
- The admin CSV export leaves out quotation figures (`admin_data_service.py:87–88`, `routes/admin_data.py:35`).
- `POST /business/admin/backups` runs `mysqldump` of the whole database to `backend/backups/` on the server, which includes quotation rows. The listing route's docstring reads "listed, never downloadable here".

---

## 4. Hashing

**Theirs hashes on the server only.**

- The hash function is in `backend/app/services/ledger_service.py`:
  ```python
  def compute_hash(prev_hash: str, payload: dict) -> str:
      material = (prev_hash or GENESIS_HASH) + canonicalize(payload)
      return hashlib.sha256(material.encode("utf-8")).hexdigest()
  ```
- `submit_quotation` (`requirement_service.py:756–757`) computes `entry_hash` from the server-received payload and stores it as `submission_hash`. The receipt returns `truncated_hash=entry_hash[-12:]`.
- At release, `_release_one` (`requirement_service.py:1128–1159`) recomputes the hash and sets `integrity_status` to `valid` or `flagged`.
- The hashed payload covers `requirement_id`, `business_id`, `total_price`, `line_items`, `delivery_lead_time`, `payment_terms`, `validity_period` and `notes`, plus `spec_responses` and `over_budget_reason` when present. Quotation attachments are uploaded after the receipt and are not part of the hash.
- Other server-side `hashlib.sha256` uses are OTP HMACs (`auth_service.py:115`), file digests for messages and document requests, and AI-extraction cache keys.
- **Frontend:** there is no hashing library in `frontend/package.json`, and no `crypto.subtle`, `digest(`, `createHash` or SHA call anywhere under `frontend/`. `QuotationSubmission.tsx:9–10` says it "never derives or recomputes a hash on the device". The frontend only displays `receipt.truncated_hash` (`app/submit-quotation.tsx:234`) and `entry_hash` (`features/ledger/LedgerAudit.tsx`). `mappers.ts:416` sets `hashTruncated: ''` with the comment "BACKEND GAP — only returned once, on the initial sealed receipt".

---

## 5. Database and schema

| | Ours | Theirs |
|---|---|---|
| Engine | PostgreSQL | **MySQL** (`mysql+pymysql://`). Their tests use SQLite in memory. |
| SQL dialect | PostgreSQL | MySQL. Raw DDL uses `ALTER TABLE … MODIFY`, `DROP INDEX`, `BOOLEAN … DEFAULT 1`, `DATETIME`. `backend/scripts/backup.py` exits unless the driver is `mysql`. |
| Access layer | raw SQL via `pg`, no ORM | SQLModel / SQLAlchemy ORM |
| Migrations | numbered SQL files `001_init.sql`–`004_semantic_matching.sql`, run by `src/db/migrate.ts` | **none**. `SQLModel.metadata.create_all()` runs at startup, followed by 40 hand-written `_add_column_if_missing` / `_migrate_*` calls in `backend/app/core/database.py` |
| **pgvector** | **yes**: `CREATE EXTENSION IF NOT EXISTS vector;`, `vector(1536)` columns | **no** |
| Embeddings | OpenAI embeddings (1536-dim) stored in `vector(1536)` columns | fastembed `BAAI/bge-small-en-v1.5` (384-dim), run locally. Stored as JSON text in `TEXT` columns (`Requirement.embedding`, `User.capability_embedding`) and indexed in an embedded on-disk **Qdrant** store (`qdrant_data/requirements`) |
| Tables | 7: `businesses`, `requirements`, `quotations`, `ledger_entries`, `accounts`, `refresh_tokens`, `business_capability_embeddings` | 28 SQLModel tables (default table names): `user`, `requirement`, `quotation`, `ledgerentry`, `requirementattachment`, `quotationattachment`, `quotationdocumentrequest`, `businessdocument`, `businessreport`, `clarificationquestion`, `deliveryschedule`, `emailchangeotp`, `emailverification`, `message`, `messagethread`, `moderationaction`, `notification`, `orderupdate`, `passwordchangeotp`, `platformsetting`, `portfolioitem`, `profilechangerequest`, `savedrequirement`, `transactioncloseout`, `verificationreview`, `withdrawalstrike`, `adminaction`, `admindocument` |
| Identity model | separate `accounts` and `businesses` | a single `user` table holds the account, business profile, `role` (buyer/seller) and admin flags |
| Status storage | — | lowercase strings, e.g. `sealed`, `released`, `withdrawn`, `voided`, `open`, `closed`, `award_pending`, `insufficient_quotations` |

`backend/app/core/config.py:18` commits a default `DATABASE_URL` that contains a plaintext MySQL `root` password.

---

## 6. Contradictions with our `CLAUDE.md`

Our only `CLAUDE.md` is `frontend/CLAUDE.md`. Theirs has the same file with one line changed.

| Our `CLAUDE.md` says | Theirs |
|---|---|
| "Icons come from `lucide-react-native`. Size and colour every icon from `tokens.ts`…" | Their `frontend/CLAUDE.md` replaces this line with "If the design has icons, build them from simple shapes. There is no icon library." `lucide-react-native` is not in their `package.json`, and no file imports it. |
| "Never localStorage or sessionStorage. React state only." | `frontend/lib/api/client.ts:18,22,26` reads, writes and removes the auth token in `window.localStorage`. `features/home-feed/HomeFeed.tsx:1175,1201` stores a guide-hidden flag in `window.localStorage`. |
| "Only values from `tokens.ts`. No raw hex…" | Raw hex appears in `features/business-profile/BusinessProfile.tsx:1179` (`'#fff'`) and `features/settings/AccountSettings.tsx:667–670` (`'#FBFAF9'`, `'#1B1B1A'`). No numeric `fontWeight` was found. |
| "Use types as they are. Do not add fields." | `lib/types/index.ts` adds 10 types and more than 20 fields, and changes four unions (see §2). |
| "Mock data lives in each feature's folder, in `mock.ts`." | There are no `mock.ts` files in `frontend/features/`. |
| "`app/` — expo-router routes, thin wrappers only" | `app/login.tsx` is 1,457 lines, `app/x~7Qz_k9-Ra/index.tsx` 584, `app/x~7Qz_k9-Ra/documents.tsx` 477, `app/requirement.tsx` 462. |
| "Sealed quotation rule … Quotation contents are invisible until the closing timestamp … Never pass quotation data into a sealed state." | Voided quotations were never released, yet their contents are returned to the buyer and to admins (§3a). The contents of quotations withdrawn while sealed are returned after release (§3b). |
| "Do not show an aggregate quotation price range anywhere." | Not found. The only price range is the requirement's own budget (`app/x~7Qz_k9-Ra/requirements.tsx:55,152`, `formatPriceRange(r.price_min, r.price_max)`). |
| "Do not build prototype state-switcher tabs from the designs." | Not found. `RequirementDetail.tsx:1754` mentions the prototype's state-switcher only in a comment. |
| Widths: `layout.maxWidthDashboard` / `layout.maxWidthWide` | Used (14 references). No contradiction found. |
