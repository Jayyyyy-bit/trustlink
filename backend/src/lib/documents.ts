// src/lib/documents.ts
// What counts as an acceptable verification document, shared by the upload route and
// POST /businesses (which checks the required ones are there).

import type { BusinessType } from '../types';

export const DOCUMENT_TYPES = ['DTI', 'SEC', 'CDA', 'BIR', 'MAYORS_PERMIT'] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

export const DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
] as const;
export type DocumentMimeType = (typeof DOCUMENT_MIME_TYPES)[number];

/** Which agency's certificate proves the business exists: DTI for a sole proprietorship (business
 *  name registration), SEC for a partnership or corporation, CDA for a cooperative. BIR Form 2303
 *  is required on top of this for all four; the Mayor's permit is always optional. */
export function registrationDocumentType(businessType: BusinessType): 'DTI' | 'SEC' | 'CDA' {
  switch (businessType) {
    case 'SOLE_PROP': return 'DTI';
    case 'PARTNERSHIP':
    case 'CORPORATION': return 'SEC';
    case 'COOPERATIVE': return 'CDA';
  }
}

export function requiredDocumentTypes(businessType: BusinessType): DocumentType[] {
  return [registrationDocumentType(businessType), 'BIR'];
}

const HEIF_BRANDS = ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1'];

/** Whether the bytes really are what the Content-Type says. The header is just a claim. */
export function matchesMimeType(bytes: Buffer, mime: DocumentMimeType): boolean {
  const startsWith = (sig: number[], offset = 0) => sig.every((b, i) => bytes[offset + i] === b);
  switch (mime) {
    case 'application/pdf':
      return startsWith([0x25, 0x50, 0x44, 0x46, 0x2d]); // %PDF-
    case 'image/jpeg':
      return startsWith([0xff, 0xd8, 0xff]);
    case 'image/png':
      return startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case 'image/webp':
      return startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8); // RIFF....WEBP
    case 'image/heic':
    case 'image/heif':
      return startsWith([0x66, 0x74, 0x79, 0x70], 4) && HEIF_BRANDS.includes(bytes.subarray(8, 12).toString('latin1'));
  }
}

/** A name safe to store and show back: no paths, no control characters, bounded length. */
export function cleanFilename(raw: string): string {
  const base = raw.split(/[\\/]/).pop() ?? '';
  const cleaned = base.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  return cleaned.slice(0, 200);
}
