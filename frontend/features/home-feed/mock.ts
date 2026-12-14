// features/home-feed/mock.ts
// Mock data for the app header (app/_layout.tsx) when EXPO_PUBLIC_USE_MOCK_DATA is on. The
// home feed itself always reads from the backend.

import type { Business, Alert } from '../../lib/types';

function hoursFromNow(h: number): string {
  return new Date(Date.now() + h * 3600_000).toISOString();
}

/* ─── Viewer ────────────────────────────────────────── */

export const mockViewer: Business = {
  id: 'biz-santiago',
  registeredName: 'Santiago Metal Works',
  displayName: null,
  businessType: 'SOLE_PROP',
  category: 'Construction',
  city: 'Quezon City',
  province: 'Metro Manila',
  contactPerson: 'Renato Santiago',
  contactMobile: '+63 917 555 0118',
  capabilities: ['Steel fabrication', 'Metal supply', 'Welding', 'Powder coating'],
  serviceAreas: ['Metro Manila', 'Rizal', 'Bulacan'],
  credibility: {
    status: 'VERIFIED',
    verifiedAt: '2026-02-12T09:00:00+08:00',
    recheckDueAt: '2027-02-12T09:00:00+08:00',
    tier: 2,
    requirementsPosted: 9,
    requirementsAwarded: 6,
    quotationsSubmitted: 34,
    quotationsAwarded: 14,
  },
  profileCompletionPct: 80,
  memberSinceYear: 2024,
};

/* ─── Alerts ────────────────────────────────────────── */

export const mockAlerts: Alert[] = [
  { id: 'alert-1', type: 'REQUIREMENT_CLOSING', title: 'Your requirement is closing soon', detail: 'RQ-4776 · Powder coating service for 200 steel railings · 9 hours remaining', createdAt: hoursFromNow(-0.3), urgent: true, read: false },
  { id: 'alert-2', type: 'QUOTATION_RECEIVED', title: 'New quotation received', detail: 'Ramos Construction Supply · RQ-4821 · Rebar and cement supply', createdAt: hoursFromNow(-1), urgent: false, read: false },
  { id: 'alert-3', type: 'DECISION', title: 'Your quotation was shortlisted', detail: 'Vertex Builders Inc. · RQ-4815 · Scaffolding rental, 30 days', createdAt: hoursFromNow(-4), urgent: false, read: false },
  { id: 'alert-4', type: 'DECISION', title: 'Your quotation was awarded', detail: 'Bayan Builders Supply · RQ-4770 · Steel roof trusses, 220 sqm workshop', createdAt: hoursFromNow(-24), urgent: false, read: false },
  { id: 'alert-5', type: 'VERIFICATION', title: 'Your business verification was approved', detail: 'Santiago Metal Works · DTI and BIR records checked · valid to Feb 2027', createdAt: hoursFromNow(-72), urgent: false, read: true },
  { id: 'alert-6', type: 'VERIFICATION', title: 'Trust Tier increased to Tier 2', detail: 'Santiago Metal Works · based on verified documents and 6 awarded requirements', createdAt: hoursFromNow(-144), urgent: false, read: true },
];
