// src/routes/documents.ts
// Verification documents, uploaded from onboarding's last step. Mounted at
// /businesses/documents (before businessesRouter, so "documents" is never read as an :id).
//
// These are seen only by the verifying team. This file never sends file content to anyone
// (admins read them through routes/admin.ts, while a business is pending),
// the owner included: the list below is metadata only, and nothing else in the backend
// reads the table except POST /businesses, which attaches the rows to the new business.
//
// The upload happens before the business exists (the business is created on submit), so a
// document belongs to the account first. Once the business exists it is final, with one
// exception: a REJECTED business may replace its documents (and then resubmit, see
// POST /businesses/resubmit). Nothing else about them can change.

import { createHash, randomUUID } from 'node:crypto';
import express, { Router, type NextFunction, type Request, type Response } from 'express';
import { authenticate } from '../middleware/auth';
import type { BusinessType } from '../types';
import { pool } from '../db/pool';
import {
  cleanFilename,
  DOCUMENT_MIME_TYPES,
  DOCUMENT_TYPES,
  matchesMimeType,
  requiredDocumentTypes,
  MAX_DOCUMENT_BYTES,
  type DocumentMimeType,
  type DocumentType,
} from '../lib/documents';

export const documentsRouter = Router();

interface DocumentMetadata {
  id: string;
  type: DocumentType;
  filename: string;
  mimeType: DocumentMimeType;
  sizeBytes: number;
  uploadedAt: string;
}

interface DocumentMetadataRow {
  id: string;
  document_type: DocumentType;
  filename: string;
  mime_type: DocumentMimeType;
  size_bytes: number;
  uploaded_at: Date;
}

const METADATA_COLUMNS = 'id, document_type, filename, mime_type, size_bytes, uploaded_at';

function toMetadata(row: DocumentMetadataRow): DocumentMetadata {
  return {
    id: row.id,
    type: row.document_type,
    filename: row.filename,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    uploadedAt: row.uploaded_at.toISOString(),
  };
}

const isDocumentType = (v: unknown): v is DocumentType => DOCUMENT_TYPES.includes(v as DocumentType);

// The file is the request body, as-is, with its own Content-Type — no multipart to parse.
const rawBody = express.raw({ type: [...DOCUMENT_MIME_TYPES], limit: MAX_DOCUMENT_BYTES });

/** Same as `rawBody`, but a file over the limit gets the same JSON error as everything else
 *  here, not the framework's HTML page (which the app can't read). */
function readFile(req: Request, res: Response, next: NextFunction): void {
  rawBody(req, res, (err?: unknown) => {
    if ((err as { status?: number } | undefined)?.status === 413) {
      res.status(413).json({ error: `That file is too large. The limit is ${MAX_DOCUMENT_BYTES / 1024 / 1024} MB.` });
      return;
    }
    next(err);
  });
}

// GET /businesses/documents — what the caller has uploaded so far. Metadata only.
documentsRouter.get('/', authenticate, async (req, res) => {
  const { rows } = await pool.query<DocumentMetadataRow>(
    `SELECT ${METADATA_COLUMNS} FROM business_documents WHERE account_id = $1 ORDER BY uploaded_at`,
    [req.accountId],
  );
  res.json(rows.map(toMetadata));
});

// POST /businesses/documents?type=BIR&filename=bir.pdf — body is the file. Replaces any
// earlier upload of the same type.
documentsRouter.post('/', authenticate, readFile, async (req, res) => {
  const { type, filename } = req.query;
  if (!isDocumentType(type)) {
    res.status(400).json({ error: `type must be one of ${DOCUMENT_TYPES.join(', ')}` });
    return;
  }

  // An account with a business may only replace documents while that business is rejected.
  if (req.businessId) {
    const { rows: own } = await pool.query<{ credibility_status: string; business_type: BusinessType }>(
      'SELECT credibility_status, business_type FROM businesses WHERE id = $1',
      [req.businessId],
    );
    const business = own[0];
    if (!business || business.credibility_status !== 'REJECTED') {
      res.status(409).json({ error: 'Your documents were already submitted' });
      return;
    }
    if (![...requiredDocumentTypes(business.business_type), 'MAYORS_PERMIT'].includes(type)) {
      res.status(400).json({ error: 'That document is not one this business needs' });
      return;
    }
  }
  const name = typeof filename === 'string' ? cleanFilename(filename) : '';
  if (!name) {
    res.status(400).json({ error: 'filename is required' });
    return;
  }

  const body: unknown = req.body;
  if (!Buffer.isBuffer(body)) {
    res.status(415).json({ error: 'Upload a PDF or an image (JPEG, PNG, WebP or HEIC).' });
    return;
  }
  if (body.length === 0) {
    res.status(400).json({ error: 'That file is empty.' });
    return;
  }
  const mime = (req.header('content-type') ?? '').split(';')[0]?.trim() as DocumentMimeType;
  if (!matchesMimeType(body, mime)) {
    res.status(415).json({ error: 'That file does not look like the type it says it is. Upload a PDF or an image.' });
    return;
  }

  const { rows } = await pool.query<DocumentMetadataRow>(
    `INSERT INTO business_documents (id, account_id, document_type, filename, mime_type, size_bytes, sha256, content, business_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (account_id, document_type) DO UPDATE
       SET id = EXCLUDED.id, filename = EXCLUDED.filename, mime_type = EXCLUDED.mime_type,
           size_bytes = EXCLUDED.size_bytes, sha256 = EXCLUDED.sha256, content = EXCLUDED.content,
           uploaded_at = now()
     RETURNING ${METADATA_COLUMNS}`,
    [randomUUID(), req.accountId, type, name, mime, body.length, createHash('sha256').update(body).digest('hex'), body, req.businessId ?? null],
  );
  res.status(201).json(toMetadata(rows[0] as DocumentMetadataRow));
});

// DELETE /businesses/documents/:type — remove an upload before submitting.
documentsRouter.delete('/:type', authenticate, async (req, res) => {
  if (req.businessId) {
    res.status(409).json({ error: 'Your documents were already submitted' });
    return;
  }
  if (!isDocumentType(req.params.type)) {
    res.status(400).json({ error: `type must be one of ${DOCUMENT_TYPES.join(', ')}` });
    return;
  }
  await pool.query('DELETE FROM business_documents WHERE account_id = $1 AND document_type = $2 AND business_id IS NULL', [
    req.accountId,
    req.params.type,
  ]);
  res.status(204).send();
});
