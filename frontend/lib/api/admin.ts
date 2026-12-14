// lib/api/admin.ts
// Admin verification review, onto backend/src/routes/admin.ts. Every call needs an admin
// account; anyone else gets a 403 from the server, whatever the app shows.

import { apiBlob, apiFetch } from './client';
import type { BusinessStatus, BusinessType } from '../types';
import type { DocumentType } from './documents';

export interface QueueItem {
  id: string;
  registeredName: string;
  displayName: string | null;
  businessType: BusinessType;
  category: string;
  city: string;
  province: string;
  status: BusinessStatus;
  submittedAt: string;
  reviewedAt: string | null;
  documentCount: number;
  /** An admin has rejected this business before (it is back after a resubmission). */
  previouslyRejected: boolean;
}

export interface ReviewDocument {
  id: string;
  type: DocumentType;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
}

/** What the business typed, what it uploaded, and where the review stands. */
export interface ReviewDetail {
  id: string;
  registeredName: string;
  displayName: string | null;
  businessType: BusinessType;
  category: string;
  city: string;
  province: string;
  contactPerson: string;
  contactMobile: string;
  ownerEmail: string | null;
  capabilities: string[];
  serviceAreas: string[];
  status: BusinessStatus;
  submittedAt: string;
  verifiedAt: string | null;
  recheckDueAt: string | null;
  rejectionReason: string | null;
  reviewedAt: string | null;
  requiredDocuments: DocumentType[];
  missingDocuments: DocumentType[];
  /** False once the business has been decided: the files can no longer be opened. */
  documentsViewable: boolean;
  documents: ReviewDocument[];
  /** Every earlier rejection, newest first, from the append-only audit log. */
  rejections: { at: string; reason: string; adminEmail: string }[];
  /** Each time it was submitted for review, newest first. */
  submissions: { kind: 'INITIAL' | 'RESUBMISSION'; at: string }[];
}

export function listReviewQueue(): Promise<QueueItem[]> {
  return apiFetch<QueueItem[]>('/admin/businesses?status=PENDING');
}

export function getReviewDetail(id: string): Promise<ReviewDetail> {
  return apiFetch<ReviewDetail>(`/admin/businesses/${encodeURIComponent(id)}`);
}

/** The file itself. Only works while the business is still pending. */
export function fetchReviewDocument(id: string, type: DocumentType): Promise<Blob> {
  return apiBlob(`/admin/businesses/${encodeURIComponent(id)}/documents/${type}`);
}

export function approveBusiness(id: string): Promise<void> {
  return apiFetch<void>(`/admin/businesses/${encodeURIComponent(id)}/approve`, { method: 'POST' });
}

export function rejectBusiness(id: string, reason: string): Promise<void> {
  return apiFetch<void>(`/admin/businesses/${encodeURIComponent(id)}/reject`, { method: 'POST', body: { reason } });
}

// ─── Directory, dashboard, system ─────────────────────────────────────────────────────────

export type DirectoryStatus = BusinessStatus | 'ALL';

export function listBusinesses(status: DirectoryStatus, q = ''): Promise<QueueItem[]> {
  const query = `status=${status}${q.trim() ? `&q=${encodeURIComponent(q.trim())}` : ''}`;
  return apiFetch<QueueItem[]>(`/admin/businesses?${query}`);
}

export interface Dashboard {
  verification: { pending: number; verified: number; rejected: number; expired: number; oldestPendingSubmittedAt: string | null };
  businesses: { total: number };
  accounts: { business: number; admin: number; withoutBusiness: number };
  requirements: Record<string, number>;
  quotations: Record<string, number>;
  recentDecisions: { id: string; name: string; status: BusinessStatus; reviewedAt: string }[];
}

export function getDashboard(): Promise<Dashboard> {
  return apiFetch<Dashboard>('/admin/dashboard');
}

export interface SystemHealth {
  checkedAt: string;
  api: { ok: boolean; startedAt: string; uptimeSeconds: number; environment: string; node: string };
  database:
    | { ok: true; latencyMs: number; server: string; sizeBytes: number; migrationsApplied: number; latestMigration: string | null; pgvector: string | null; pendingMigrations: string[] | null; pool: { total: number; idle: number; waiting: number } }
    | { ok: false; latencyMs: number; error: string };
  releaseJob: { schedule: string; started: boolean; running: boolean; lastRunAt: string | null; lastDurationMs: number | null; lastError: string | null; stalled: boolean };
  embeddings: { state: 'OFF' | 'WORKING' | 'FAILING' | 'UNTESTED'; lastSuccessAt: string | null; lastFailureAt: string | null; lastFailure: string | null };
}

export function getSystemHealth(): Promise<SystemHealth> {
  return apiFetch<SystemHealth>('/admin/system/health');
}

export interface AiStatus {
  provider: string;
  purpose: string;
  model: string;
  configured: boolean;
  matching: 'SEMANTIC' | 'FALLBACK';
  coverage: { businesses: { total: number; embedded: number }; openRequirements: { total: number; embedded: number } };
  sinceProcessStart: { lastSuccessAt: string | null; lastFailureAt: string | null; lastFailure: string | null };
}

export function getAiStatus(): Promise<AiStatus> {
  return apiFetch<AiStatus>('/admin/system/ai');
}

export function testAiConnection(): Promise<{ ok: boolean; latencyMs: number; error?: string }> {
  return apiFetch('/admin/system/ai/test', { method: 'POST' });
}

// ─── Audit log ────────────────────────────────────────────────────────────────────────────

export interface AuditEntry {
  id: string;
  sequence: number;
  at: string;
  adminId: string;
  adminEmail: string;
  businessId: string;
  businessName: string;
  outcome: 'APPROVED' | 'REJECTED';
  reason: string | null;
  /** Rebuilt from the business's decision columns when the log was introduced. */
  backfilled: boolean;
}

export interface AuditPage {
  entries: AuditEntry[];
  hasMore: boolean;
  total: number;
  admins: { id: string; email: string; decisions: number }[];
}

export function getAudit(filter: { admin?: string; outcome?: 'APPROVED' | 'REJECTED'; before?: number }): Promise<AuditPage> {
  const q = new URLSearchParams();
  if (filter.admin) q.set('admin', filter.admin);
  if (filter.outcome) q.set('outcome', filter.outcome);
  if (filter.before !== undefined) q.set('before', String(filter.before));
  const qs = q.toString();
  return apiFetch<AuditPage>(`/admin/audit${qs ? `?${qs}` : ''}`);
}

// ─── Ledger integrity ─────────────────────────────────────────────────────────────────────

export interface LedgerBreak {
  sequence: number;
  entryId: string;
  type: string;
  kind: 'BROKEN_LINK' | 'HASH_MISMATCH' | 'PAYLOAD_MISMATCH';
  message: string;
  expected: string | null;
  found: string | null;
  affectedSequences: number[];
}

export interface LedgerReport {
  checkedAt: string;
  intact: boolean;
  totalEntries: number;
  firstSequence: number | null;
  lastSequence: number | null;
  recomputed: number;
  linkOnly: number;
  sequenceGaps: number;
  breakCount: number;
  breaks: LedgerBreak[];
  firstBreakSequence: number | null;
  entriesFromFirstBreak: number | null;
}

export function verifyLedger(): Promise<LedgerReport> {
  return apiFetch<LedgerReport>('/admin/ledger/verify');
}

// ─── Dashboard metrics ────────────────────────────────────────────────────────────────────

export interface DashboardMetrics {
  days: number;
  queue: { day: string; submitted: number; approved: number; rejected: number }[];
  requirements: { day: string; posted: number; closed: number }[];
  quotationsPerRequirement: { closedRequirements: number; buckets: { label: string; count: number }[] };
  integrity: { valid: number; flagged: number };
  figures: {
    businesses: { pending: number; verified: number; rejected: number };
    openRequirements: number;
    closedWithNoAward: number;
    medianQuotationsPerClosedRequirement: number | null;
  };
}

export function getMetrics(days: number): Promise<DashboardMetrics> {
  return apiFetch<DashboardMetrics>(`/admin/dashboard/metrics?days=${days}`);
}
