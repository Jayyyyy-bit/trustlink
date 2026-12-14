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
    | { ok: true; latencyMs: number; server: string; sizeBytes: number; migrationsApplied: number; latestMigration: string | null; pgvector: string | null; pool: { total: number; idle: number; waiting: number } }
    | { ok: false; latencyMs: number; error: string };
  releaseJob: { schedule: string; started: boolean; running: boolean; lastRunAt: string | null; lastDurationMs: number | null; lastError: string | null };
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
