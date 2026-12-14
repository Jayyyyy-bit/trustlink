// src/routes/admin.ts
// Admin verification review, mounted at /admin. Every route needs an authenticated account whose
// `is_admin` is true (`requireAdmin`). There is no route that makes someone an admin.
//
// This is the only place uploaded documents are ever served, and only while the business is
// still PENDING: once it is approved or rejected the files are no longer reachable through the
// API. Nothing here is cached (`no-store`) and a file is never rendered as anything but what it
// is (`nosniff`, plus a CSP that disables scripts and embedding).

import { Router } from 'express';
import { authenticateAccount, requireAdmin } from '../middleware/auth';
import { pool } from '../db/pool';
import { DOCUMENT_TYPES, requiredDocumentTypes, type DocumentType } from '../lib/documents';
import { EMBEDDING_MODEL, embedTexts, embeddingsConfigured } from '../lib/embeddings';
import { aiCallStatus, processStartedAt, releaseJobStatus, safeErrorMessage } from '../lib/system-status';
import type { BusinessStatus, BusinessType } from '../types';

export const adminRouter = Router();
adminRouter.use(authenticateAccount, requireAdmin);

const STATUSES: readonly BusinessStatus[] = ['UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED', 'EXPIRED'];
const LIST_LIMIT = 200;
const MAX_REASON_LENGTH = 1000;

interface QueueRow {
  id: string;
  registered_name: string;
  display_name: string | null;
  business_type: BusinessType;
  category: string;
  city: string;
  province: string;
  credibility_status: BusinessStatus;
  submitted_at: Date;
  reviewed_at: Date | null;
  document_count: string;
}

// GET /admin/businesses?status=PENDING&q=name — newest submission first. Status defaults to
// PENDING; ALL lists every status (the business directory). `q` matches registered or display name.
adminRouter.get('/businesses', async (req, res) => {
  const status = req.query.status === undefined ? 'PENDING' : req.query.status;
  if (typeof status !== 'string' || (status !== 'ALL' && !STATUSES.includes(status as BusinessStatus))) {
    res.status(400).json({ error: `status must be ALL or one of ${STATUSES.join(', ')}` });
    return;
  }
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
  const { rows } = await pool.query<QueueRow>(
    `SELECT b.id, b.registered_name, b.display_name, b.business_type, b.category, b.city, b.province,
            b.credibility_status, b.submitted_at, b.reviewed_at,
            (SELECT count(*) FROM business_documents d WHERE d.business_id = b.id) AS document_count
     FROM businesses b
     WHERE ($1 = 'ALL' OR b.credibility_status = $1)
       AND ($2 = '' OR b.registered_name ILIKE '%' || $2 || '%' OR b.display_name ILIKE '%' || $2 || '%')
     ORDER BY b.submitted_at DESC
     LIMIT ${LIST_LIMIT}`,
    [status, q.replace(/[%_\\]/g, (c) => `\\${c}`)],
  );
  res.json(
    rows.map((r) => ({
      id: r.id,
      registeredName: r.registered_name,
      displayName: r.display_name,
      businessType: r.business_type,
      category: r.category,
      city: r.city,
      province: r.province,
      status: r.credibility_status,
      submittedAt: r.submitted_at.toISOString(),
      reviewedAt: r.reviewed_at ? r.reviewed_at.toISOString() : null,
      documentCount: Number(r.document_count),
    })),
  );
});

interface DetailRow {
  id: string;
  registered_name: string;
  display_name: string | null;
  business_type: BusinessType;
  category: string;
  city: string;
  province: string;
  contact_person: string;
  contact_mobile: string;
  capabilities: string[];
  service_areas: string[];
  credibility_status: BusinessStatus;
  credibility_verified_at: Date | null;
  credibility_recheck_due_at: Date | null;
  credibility_rejection_reason: string | null;
  submitted_at: Date;
  reviewed_at: Date | null;
  owner_email: string | null;
}

interface DocRow {
  id: string;
  document_type: DocumentType;
  filename: string;
  mime_type: string;
  size_bytes: number;
  uploaded_at: Date;
}

const iso = (d: Date | null) => (d ? d.toISOString() : null);

// GET /admin/businesses/:id — everything the business entered, plus the metadata of what it
// uploaded and which required documents are missing. File content is a separate route.
adminRouter.get('/businesses/:id', async (req, res) => {
  const { rows } = await pool.query<DetailRow>(
    `SELECT b.id, b.registered_name, b.display_name, b.business_type, b.category, b.city, b.province,
            b.contact_person, b.contact_mobile, b.capabilities, b.service_areas,
            b.credibility_status, b.credibility_verified_at, b.credibility_recheck_due_at,
            b.credibility_rejection_reason, b.submitted_at, b.reviewed_at,
            (SELECT a.email FROM accounts a WHERE a.business_id = b.id LIMIT 1) AS owner_email
     FROM businesses b WHERE b.id = $1`,
    [req.params.id],
  );
  const b = rows[0];
  if (!b) {
    res.status(404).json({ error: 'Business not found' });
    return;
  }

  const docs = await pool.query<DocRow>(
    `SELECT id, document_type, filename, mime_type, size_bytes, uploaded_at
     FROM business_documents WHERE business_id = $1 ORDER BY uploaded_at`,
    [b.id],
  );
  const present = new Set(docs.rows.map((d) => d.document_type));
  const required = requiredDocumentTypes(b.business_type);

  res.json({
    id: b.id,
    registeredName: b.registered_name,
    displayName: b.display_name,
    businessType: b.business_type,
    category: b.category,
    city: b.city,
    province: b.province,
    contactPerson: b.contact_person,
    contactMobile: b.contact_mobile,
    ownerEmail: b.owner_email,
    capabilities: b.capabilities,
    serviceAreas: b.service_areas,
    status: b.credibility_status,
    submittedAt: b.submitted_at.toISOString(),
    verifiedAt: iso(b.credibility_verified_at),
    recheckDueAt: iso(b.credibility_recheck_due_at),
    rejectionReason: b.credibility_rejection_reason,
    reviewedAt: iso(b.reviewed_at),
    requiredDocuments: required,
    missingDocuments: required.filter((t) => !present.has(t)),
    // Files can be opened only while the business is still waiting for review.
    documentsViewable: b.credibility_status === 'PENDING',
    documents: docs.rows.map((d) => ({
      id: d.id,
      type: d.document_type,
      filename: d.filename,
      mimeType: d.mime_type,
      sizeBytes: d.size_bytes,
      uploadedAt: d.uploaded_at.toISOString(),
    })),
  });
});

// GET /admin/businesses/:id/documents/:type — the file itself, while the business is PENDING.
adminRouter.get('/businesses/:id/documents/:type', async (req, res) => {
  const type = req.params.type as DocumentType;
  if (!DOCUMENT_TYPES.includes(type)) {
    res.status(400).json({ error: `type must be one of ${DOCUMENT_TYPES.join(', ')}` });
    return;
  }
  const { rows } = await pool.query<{ status: BusinessStatus; mime_type: string; content: Buffer; filename: string }>(
    `SELECT b.credibility_status AS status, d.mime_type, d.content, d.filename
     FROM business_documents d JOIN businesses b ON b.id = d.business_id
     WHERE b.id = $1 AND d.document_type = $2`,
    [req.params.id, type],
  );
  const doc = rows[0];
  if (!doc) {
    res.status(404).json({ error: 'Document not found' });
    return;
  }
  if (doc.status !== 'PENDING') {
    res.status(409).json({ error: 'Documents can be opened only while a business is awaiting review.' });
    return;
  }
  res.set({
    'Content-Type': doc.mime_type,
    'Content-Length': String(doc.content.length),
    'Content-Disposition': 'inline',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox",
  });
  res.send(doc.content);
});

// Only a PENDING business can be decided, and an admin can't decide their own.
async function loadForDecision(
  businessId: string,
  adminAccountId: string,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const { rows } = await pool.query<{ credibility_status: BusinessStatus; own: boolean }>(
    `SELECT b.credibility_status,
            EXISTS (SELECT 1 FROM accounts a WHERE a.id = $2 AND a.business_id = b.id) AS own
     FROM businesses b WHERE b.id = $1`,
    [businessId, adminAccountId],
  );
  const row = rows[0];
  if (!row) return { ok: false, status: 404, error: 'Business not found' };
  if (row.own) return { ok: false, status: 403, error: 'You cannot review your own business' };
  if (row.credibility_status !== 'PENDING') {
    return { ok: false, status: 409, error: `This business is ${row.credibility_status}, not awaiting review.` };
  }
  return { ok: true };
}

// POST /admin/businesses/:id/approve — VERIFIED, dated now, re-check due twelve months out. It
// also refuses if a required document is missing, so a business can't be verified on paper
// that was never provided.
adminRouter.post('/businesses/:id/approve', async (req, res) => {
  const adminId = req.accountId as string;
  const gate = await loadForDecision(req.params.id, adminId);
  if (!gate.ok) {
    res.status(gate.status).json({ error: gate.error });
    return;
  }
  const { rows } = await pool.query<{ business_type: BusinessType; doc_types: DocumentType[] }>(
    `SELECT b.business_type,
            COALESCE((SELECT array_agg(d.document_type) FROM business_documents d WHERE d.business_id = b.id), '{}') AS doc_types
     FROM businesses b WHERE b.id = $1`,
    [req.params.id],
  );
  const row = rows[0];
  const missing = row ? requiredDocumentTypes(row.business_type).filter((t) => !row.doc_types.includes(t)) : [];
  if (missing.length > 0) {
    res.status(409).json({ error: `Missing required documents: ${missing.join(', ')}` });
    return;
  }

  // The WHERE re-checks the status so two admins acting at once can't both decide.
  const updated = await pool.query<{ credibility_verified_at: Date; credibility_recheck_due_at: Date }>(
    `UPDATE businesses
     SET credibility_status = 'VERIFIED',
         credibility_verified_at = now(),
         credibility_recheck_due_at = now() + interval '12 months',
         credibility_rejection_reason = NULL,
         reviewed_at = now(),
         reviewed_by = $2
     WHERE id = $1 AND credibility_status = 'PENDING'
     RETURNING credibility_verified_at, credibility_recheck_due_at`,
    [req.params.id, adminId],
  );
  const r = updated.rows[0];
  if (!r) {
    res.status(409).json({ error: 'This business was already reviewed.' });
    return;
  }
  res.json({
    id: req.params.id,
    status: 'VERIFIED',
    verifiedAt: r.credibility_verified_at.toISOString(),
    recheckDueAt: r.credibility_recheck_due_at.toISOString(),
  });
});

// POST /admin/businesses/:id/reject  { reason } — REJECTED, with the reason kept.
adminRouter.post('/businesses/:id/reject', async (req, res) => {
  const adminId = req.accountId as string;
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
  if (!reason) {
    res.status(400).json({ error: 'A reason is required' });
    return;
  }
  if (reason.length > MAX_REASON_LENGTH) {
    res.status(400).json({ error: `The reason must be ${MAX_REASON_LENGTH} characters or fewer` });
    return;
  }
  const gate = await loadForDecision(req.params.id, adminId);
  if (!gate.ok) {
    res.status(gate.status).json({ error: gate.error });
    return;
  }
  const updated = await pool.query(
    `UPDATE businesses
     SET credibility_status = 'REJECTED',
         credibility_verified_at = NULL,
         credibility_recheck_due_at = NULL,
         credibility_rejection_reason = $3,
         reviewed_at = now(),
         reviewed_by = $2
     WHERE id = $1 AND credibility_status = 'PENDING'`,
    [req.params.id, adminId, reason],
  );
  if (updated.rowCount === 0) {
    res.status(409).json({ error: 'This business was already reviewed.' });
    return;
  }
  res.json({ id: req.params.id, status: 'REJECTED', reason });
});

// ─── Dashboard ────────────────────────────────────────────────────────────────────────────

const countBy = (rows: { key: string; n: number }[]): Record<string, number> =>
  Object.fromEntries(rows.map((r) => [r.key, r.n]));

// GET /admin/dashboard — headline numbers for the admin home. Counts only; nothing a business
// marked private, and no quotation contents.
adminRouter.get('/dashboard', async (_req, res) => {
  const [businesses, oldest, accounts, requirements, quotations, recent] = await Promise.all([
    pool.query<{ key: string; n: number }>('SELECT credibility_status AS key, count(*)::int AS n FROM businesses GROUP BY 1'),
    pool.query<{ oldest: Date | null }>("SELECT min(submitted_at) AS oldest FROM businesses WHERE credibility_status = 'PENDING'"),
    pool.query<{ business: number; admin: number; no_business: number }>(
      `SELECT count(*) FILTER (WHERE NOT is_admin)::int AS business,
              count(*) FILTER (WHERE is_admin)::int AS admin,
              count(*) FILTER (WHERE NOT is_admin AND business_id IS NULL)::int AS no_business
       FROM accounts`,
    ),
    pool.query<{ key: string; n: number }>('SELECT status AS key, count(*)::int AS n FROM requirements GROUP BY 1'),
    pool.query<{ key: string; n: number }>('SELECT status AS key, count(*)::int AS n FROM quotations GROUP BY 1'),
    pool.query<{ id: string; registered_name: string; credibility_status: BusinessStatus; reviewed_at: Date }>(
      `SELECT id, registered_name, credibility_status, reviewed_at FROM businesses
       WHERE reviewed_at IS NOT NULL ORDER BY reviewed_at DESC LIMIT 8`,
    ),
  ]);
  const byStatus = countBy(businesses.rows);
  const acct = accounts.rows[0];
  res.json({
    verification: {
      pending: byStatus.PENDING ?? 0,
      verified: byStatus.VERIFIED ?? 0,
      rejected: byStatus.REJECTED ?? 0,
      expired: byStatus.EXPIRED ?? 0,
      oldestPendingSubmittedAt: oldest.rows[0]?.oldest ? oldest.rows[0].oldest.toISOString() : null,
    },
    businesses: { total: businesses.rows.reduce((sum, r) => sum + r.n, 0) },
    accounts: {
      business: acct?.business ?? 0,
      admin: acct?.admin ?? 0,
      withoutBusiness: acct?.no_business ?? 0,
    },
    requirements: countBy(requirements.rows),
    quotations: countBy(quotations.rows),
    recentDecisions: recent.rows.map((r) => ({
      id: r.id,
      name: r.registered_name,
      status: r.credibility_status,
      reviewedAt: r.reviewed_at.toISOString(),
    })),
  });
});

// ─── System ───────────────────────────────────────────────────────────────────────────────

// GET /admin/system/health — is the API up, can it reach the database, is the background job
// running. A failing database check is reported in the body (200), not as an error, so the page
// can show which part is down.
adminRouter.get('/system/health', async (_req, res) => {
  const began = Date.now();
  let database: Record<string, unknown>;
  try {
    const [version, size, migrations, vector] = await Promise.all([
      pool.query<{ version: string }>('SELECT version()'),
      pool.query<{ bytes: string }>('SELECT pg_database_size(current_database()) AS bytes'),
      pool.query<{ n: number; latest: string | null }>('SELECT count(*)::int AS n, max(name) AS latest FROM schema_migrations'),
      pool.query<{ extversion: string }>("SELECT extversion FROM pg_extension WHERE extname = 'vector'"),
    ]);
    database = {
      ok: true,
      latencyMs: Date.now() - began,
      server: (version.rows[0]?.version ?? '').split(' ').slice(0, 2).join(' '),
      sizeBytes: Number(size.rows[0]?.bytes ?? 0),
      migrationsApplied: migrations.rows[0]?.n ?? 0,
      latestMigration: migrations.rows[0]?.latest ?? null,
      pgvector: vector.rows[0]?.extversion ?? null,
      pool: { total: pool.totalCount, idle: pool.idleCount, waiting: pool.waitingCount },
    };
  } catch (err) {
    database = { ok: false, latencyMs: Date.now() - began, error: safeErrorMessage(err) };
  }
  res.json({
    checkedAt: new Date().toISOString(),
    api: {
      ok: true,
      startedAt: processStartedAt.toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      environment: process.env.NODE_ENV ?? 'development',
      node: process.version,
    },
    database,
    releaseJob: {
      schedule: releaseJobStatus.schedule,
      started: releaseJobStatus.started,
      running: releaseJobStatus.running,
      lastRunAt: releaseJobStatus.lastRunAt ? releaseJobStatus.lastRunAt.toISOString() : null,
      lastDurationMs: releaseJobStatus.lastDurationMs,
      lastError: releaseJobStatus.lastError,
    },
  });
});

// GET /admin/system/ai — the embeddings provider that powers feed matching. Never returns the key,
// only whether there is one.
adminRouter.get('/system/ai', async (_req, res) => {
  const [businesses, requirements] = await Promise.all([
    pool.query<{ total: number; embedded: number }>(
      `SELECT count(*)::int AS total, count(capabilities_embedding)::int AS embedded
       FROM businesses WHERE credibility_status IN ('PENDING', 'VERIFIED')`,
    ),
    pool.query<{ total: number; embedded: number }>(
      `SELECT count(*)::int AS total, count(scope_embedding)::int AS embedded
       FROM requirements WHERE status = 'OPEN'`,
    ),
  ]);
  const configured = embeddingsConfigured();
  res.json({
    provider: 'OpenAI',
    purpose: 'Turns capabilities and request text into vectors so the feed can match by meaning. Retrieval only: no text is ever generated.',
    model: EMBEDDING_MODEL,
    configured,
    // What the feed is doing right now: semantic when the key is set, else category and area only.
    matching: configured ? 'SEMANTIC' : 'FALLBACK',
    coverage: {
      businesses: businesses.rows[0] ?? { total: 0, embedded: 0 },
      openRequirements: requirements.rows[0] ?? { total: 0, embedded: 0 },
    },
    sinceProcessStart: {
      lastSuccessAt: aiCallStatus.lastSuccessAt ? aiCallStatus.lastSuccessAt.toISOString() : null,
      lastFailureAt: aiCallStatus.lastFailureAt ? aiCallStatus.lastFailureAt.toISOString() : null,
      lastFailure: aiCallStatus.lastFailure,
    },
  });
});

let lastAiTestAt = 0;

// POST /admin/system/ai/test — one real embedding call on a fixed sentence, to prove the key and
// provider work. Costs a fraction of a cent; limited to one every 5 seconds.
adminRouter.post('/system/ai/test', async (_req, res) => {
  if (!embeddingsConfigured()) {
    res.json({ ok: false, latencyMs: 0, error: 'OPENAI_API_KEY is not set on the server.' });
    return;
  }
  if (Date.now() - lastAiTestAt < 5000) {
    res.status(429).json({ error: 'Wait a few seconds before testing again.' });
    return;
  }
  lastAiTestAt = Date.now();
  const began = Date.now();
  try {
    await embedTexts(['Trustlink connectivity check']);
    res.json({ ok: true, latencyMs: Date.now() - began });
  } catch (err) {
    res.json({ ok: false, latencyMs: Date.now() - began, error: safeErrorMessage(err) });
  }
});
