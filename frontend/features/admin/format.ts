// features/admin/format.ts
import type { DocumentType } from '../../lib/api/documents';

export const DOCUMENT_LABEL: Record<DocumentType, string> = {
  DTI: 'DTI certificate of business name registration',
  SEC: 'SEC certificate of registration',
  CDA: 'CDA certificate of registration',
  BIR: 'BIR Form 2303',
  MAYORS_PERMIT: "Mayor's permit (optional)",
};

/** Short tab label. */
export const DOCUMENT_SHORT: Record<DocumentType, string> = {
  DTI: 'DTI certificate',
  SEC: 'SEC certificate',
  CDA: 'CDA certificate',
  BIR: 'BIR Form 2303',
  MAYORS_PERMIT: "Mayor's permit",
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "14 Dec 2026, 18:05" */
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatDay(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatBytes(bytes: number): string {
  return bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`;
}
