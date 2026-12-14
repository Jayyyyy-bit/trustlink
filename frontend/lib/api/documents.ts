// lib/api/documents.ts
// Verification documents for onboarding, onto backend/src/routes/documents.ts. These are
// for the verifying team only: the backend never sends a file back, so this only ever
// deals in metadata about what was uploaded.

import { apiFetch, apiUpload } from './client';
import { USE_MOCK_DATA } from './flags';

export type DocumentType = 'DTI' | 'SEC' | 'CDA' | 'BIR' | 'MAYORS_PERMIT';

export interface UploadedDocument {
  id: string;
  type: DocumentType;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
}

export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

/** What the picker hands back — a file the user chose, not yet sent anywhere. */
export interface PickedDocument {
  name: string;
  /** Always one of the types the backend accepts. */
  mimeType: string;
  /** Size once the file has been read, in bytes. */
  sizeBytes: number;
  blob: Blob;
}

const MIME_BY_EXTENSION: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  heif: 'image/heif',
};

const ACCEPTED_MIME_TYPES = new Set(Object.values(MIME_BY_EXTENSION));

export const ACCEPTED_DOCUMENT_HINT = 'PDF, JPEG, PNG, WebP or HEIC, up to 10 MB';

/** The type to upload under: the picker's own if we accept it, else guessed from the name
 *  (some pickers report nothing or a generic type). Null if it isn't a PDF or an image. */
export function resolveDocumentMimeType(name: string, reported: string | undefined): string | null {
  if (reported && ACCEPTED_MIME_TYPES.has(reported)) return reported;
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  return MIME_BY_EXTENSION[ext] ?? null;
}

export function listDocuments(): Promise<UploadedDocument[]> {
  if (USE_MOCK_DATA) return Promise.resolve([]);
  return apiFetch<UploadedDocument[]>('/businesses/documents');
}

export function deleteDocument(type: DocumentType): Promise<void> {
  if (USE_MOCK_DATA) return Promise.resolve();
  return apiFetch<void>(`/businesses/documents/${type}`, { method: 'DELETE' });
}

/** Sends one file, reporting progress from 0 to 1. Replaces an earlier upload of the same
 *  type. Aborting `signal` cancels it. */
export function uploadDocument(
  type: DocumentType,
  file: PickedDocument,
  onProgress: (fraction: number) => void,
  signal: AbortSignal,
): Promise<UploadedDocument> {
  if (USE_MOCK_DATA) {
    return new Promise((resolve, reject) => {
      let done = 0;
      const timer = setInterval(() => {
        done += 0.25;
        onProgress(Math.min(done, 1));
        if (done >= 1) {
          clearInterval(timer);
          resolve({ id: `mock-${type}`, type, filename: file.name, mimeType: file.mimeType, sizeBytes: file.sizeBytes, uploadedAt: new Date().toISOString() });
        }
      }, 150);
      signal.addEventListener('abort', () => {
        clearInterval(timer);
        reject(new DOMException('Upload cancelled', 'AbortError'));
      });
    });
  }
  const query = `type=${type}&filename=${encodeURIComponent(file.name)}`;
  return apiUpload<UploadedDocument>(`/businesses/documents?${query}`, file.blob, file.mimeType, onProgress, signal);
}
