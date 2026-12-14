// src/lib/ledger-verify.ts
// Walks the whole ledger in sequence order and reports whether the hash chain holds. Read-only:
// nothing here writes, and there is no repair.
//
// Two things are checked for every entry, and a failure of either is a break:
//   link     previous_hash must equal the stored hash of the entry before it (null for the first).
//   content  the hash is recomputed from the stored payload text and previous_hash, never trusted
//            from the stored `hash` column, and must equal it. The payload's own type and subject
//            must also agree with the row's columns.
//
// Entries written before migration 012 have no stored payload. Two of their types can still be
// rebuilt from live tables, exactly as the release job does; the rest only have their link
// checked, and are counted separately (`linkOnly`) so the report never claims more than it did.
//
// Limits worth knowing: removing the newest entries leaves a shorter chain that is still
// internally consistent, and someone who rewrote the payload, the hash and every later entry
// together would produce a valid-looking chain. The chain proves nothing was changed in place; it
// can't prove a tail was never there.

import { pool } from '../db/pool';
import { computeLedgerHash, hashCanonical, type JsonValue } from './ledger';
import { submittedPayload, type SubmittedQuotationRow } from '../jobs/release';

export type BreakKind = 'BROKEN_LINK' | 'HASH_MISMATCH' | 'PAYLOAD_MISMATCH';

export interface LedgerBreak {
  sequence: number;
  entryId: string;
  type: string;
  kind: BreakKind;
  message: string;
  expected: string | null;
  found: string | null;
  /** Sequence numbers of the entries this break puts in doubt directly. */
  affectedSequences: number[];
}

export interface LedgerReport {
  checkedAt: string;
  intact: boolean;
  totalEntries: number;
  firstSequence: number | null;
  lastSequence: number | null;
  /** Entries whose hash was recomputed from a payload and matched. */
  recomputed: number;
  /** Older entries with no stored payload that could only have their link checked. */
  linkOnly: number;
  /** Sequence numbers missing from the range. Normal when an insert was rolled back; not a break. */
  sequenceGaps: number;
  breakCount: number;
  /** At most the first 100. */
  breaks: LedgerBreak[];
  firstBreakSequence: number | null;
  /** Every entry from the first break onward builds on it, so none of them can be relied on. */
  entriesFromFirstBreak: number | null;
}

const BATCH = 1000;
const MAX_REPORTED_BREAKS = 100;

interface Row {
  id: string;
  sequence: number;
  type: string;
  subject_id: string;
  hash: string;
  previous_hash: string | null;
  payload: string | null;
}

const short = (h: string | null) => (h === null ? null : h.slice(0, 12));

/** For entries with no stored payload: rebuild it from live tables where that is exact. */
async function rebuilt(row: Row): Promise<'MATCH' | 'MISMATCH' | 'UNKNOWN'> {
  if (row.type === 'QUOTATION_SUBMITTED') {
    const { rows } = await pool.query<SubmittedQuotationRow & { requirement_ref: string }>(
      `SELECT q.id, q.ref, q.respondent_id, q.total_price, q.lead_time_days, q.payment_terms, q.validity_days,
              q.notes_to_buyer, q.attachments, q.submitted_at, q.ledger_entry_id, r.ref AS requirement_ref
       FROM quotations q JOIN requirements r ON r.id = q.requirement_id WHERE q.id = $1`,
      [row.subject_id],
    );
    const q = rows[0];
    if (!q) return 'UNKNOWN';
    const hash = computeLedgerHash(row.previous_hash, { type: 'QUOTATION_SUBMITTED', subjectId: q.id, payload: submittedPayload(q, q.requirement_ref) });
    return hash === row.hash ? 'MATCH' : 'MISMATCH';
  }
  if (row.type === 'QUOTATION_WITHDRAWN') {
    const { rows } = await pool.query<{ id: string; ref: string; withdrawn_at: Date | null }>(
      'SELECT id, ref, withdrawn_at FROM quotations WHERE id = $1',
      [row.subject_id],
    );
    const q = rows[0];
    if (!q || !q.withdrawn_at) return 'UNKNOWN';
    const payload: JsonValue = { ref: q.ref, withdrawnAt: q.withdrawn_at.toISOString() };
    const hash = computeLedgerHash(row.previous_hash, { type: 'QUOTATION_WITHDRAWN', subjectId: q.id, payload });
    return hash === row.hash ? 'MATCH' : 'MISMATCH';
  }
  return 'UNKNOWN';
}

export async function verifyLedger(): Promise<LedgerReport> {
  const breaks: LedgerBreak[] = [];
  let breakCount = 0;
  let firstBreakSequence: number | null = null;
  let firstBreakIndex = 0;
  let total = 0;
  let firstSequence: number | null = null;
  let lastSequence: number | null = null;
  let recomputed = 0;
  let linkOnly = 0;
  let gaps = 0;

  let prevHash: string | null = null;
  let prevSeq: number | null = null;
  let cursor = 0;

  const flag = (b: LedgerBreak) => {
    breakCount++;
    if (firstBreakSequence === null) {
      firstBreakSequence = b.sequence;
      firstBreakIndex = total;
    }
    if (breaks.length < MAX_REPORTED_BREAKS) breaks.push(b);
  };

  for (;;) {
    const { rows } = await pool.query<Row>(
      `SELECT id, sequence, type, subject_id, hash, previous_hash, payload
       FROM ledger_entries WHERE sequence > $1 ORDER BY sequence LIMIT ${BATCH}`,
      [cursor],
    );
    if (rows.length === 0) break;

    for (const row of rows) {
      total++;
      if (firstSequence === null) firstSequence = row.sequence;
      lastSequence = row.sequence;
      if (prevSeq !== null && row.sequence > prevSeq + 1) gaps += row.sequence - prevSeq - 1;

      // Link.
      if (row.previous_hash !== prevHash) {
        flag({
          sequence: row.sequence,
          entryId: row.id,
          type: row.type,
          kind: 'BROKEN_LINK',
          message:
            prevSeq === null
              ? 'The first entry should chain to nothing, but it names a previous hash.'
              : `This entry chains to a different hash than the one stored on entry ${prevSeq}.`,
          expected: short(prevHash),
          found: short(row.previous_hash),
          affectedSequences: prevSeq === null ? [row.sequence] : [prevSeq, row.sequence],
        });
      }

      // Content.
      if (row.payload !== null) {
        let agrees = false;
        try {
          const parsed = JSON.parse(row.payload) as { type?: unknown; subjectId?: unknown };
          agrees = parsed.type === row.type && parsed.subjectId === row.subject_id;
        } catch {
          agrees = false;
        }
        if (!agrees) {
          flag({
            sequence: row.sequence,
            entryId: row.id,
            type: row.type,
            kind: 'PAYLOAD_MISMATCH',
            message: 'The stored payload names a different type or subject than the entry row does.',
            expected: null,
            found: null,
            affectedSequences: [row.sequence],
          });
        } else {
          const recomputedHash = hashCanonical(row.previous_hash, row.payload);
          if (recomputedHash === row.hash) {
            recomputed++;
          } else {
            flag({
              sequence: row.sequence,
              entryId: row.id,
              type: row.type,
              kind: 'HASH_MISMATCH',
              message: 'Recomputing the hash from the stored payload gives a different value than the one stored.',
              expected: short(recomputedHash),
              found: short(row.hash),
              affectedSequences: [row.sequence],
            });
          }
        }
      } else {
        const outcome = await rebuilt(row);
        if (outcome === 'MATCH') recomputed++;
        else if (outcome === 'UNKNOWN') linkOnly++;
        else {
          flag({
            sequence: row.sequence,
            entryId: row.id,
            type: row.type,
            kind: 'HASH_MISMATCH',
            message: 'Rebuilding this entry from its current record gives a different hash than the one stored.',
            expected: null,
            found: short(row.hash),
            affectedSequences: [row.sequence],
          });
        }
      }

      prevHash = row.hash;
      prevSeq = row.sequence;
      cursor = row.sequence;
    }
  }

  return {
    checkedAt: new Date().toISOString(),
    intact: breakCount === 0,
    totalEntries: total,
    firstSequence,
    lastSequence,
    recomputed,
    linkOnly,
    sequenceGaps: gaps,
    breakCount,
    breaks,
    firstBreakSequence,
    entriesFromFirstBreak: firstBreakSequence === null ? null : total - firstBreakIndex + 1,
  };
}
