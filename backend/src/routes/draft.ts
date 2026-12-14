// src/routes/draft.ts
// The onboarding draft: what the user has filled in so far, and which step they were on.
// Mounted at /businesses/draft, before businessesRouter so "draft" is never read as an :id.
//
//   GET   /businesses/draft  -> { step, data, updatedAt } or null if nothing is saved
//   PATCH /businesses/draft  -> body { step?, data? }; `data` keys are merged into what is
//                               already stored, so each call can send just what changed
//
// Step ids are the frontend's OnboardingStep values, in order: LOCATION (where you operate),
// BUSINESS (your business) and CREDENTIALS (documents). The draft is deleted when
// POST /businesses succeeds.

import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { pool } from '../db/pool';

export const draftRouter = Router();

const STEPS = ['LOCATION', 'BUSINESS', 'CREDENTIALS'] as const;
type DraftStep = (typeof STEPS)[number];

const SIGNUP_INTENTS = ['FIND_SUPPLIERS', 'FIND_WORK', 'BOTH'];
const BUSINESS_TYPES = ['SOLE_PROP', 'PARTNERSHIP', 'CORPORATION', 'COOPERATIVE'];

const MAX_TEXT = 200;
const MAX_LIST_ITEMS = 40;

type FieldCheck = (value: unknown) => boolean;

const text: FieldCheck = (v) => typeof v === 'string' && v.length <= MAX_TEXT;
const oneOf = (allowed: string[]): FieldCheck => (v) => v === '' || (typeof v === 'string' && allowed.includes(v));
const textList: FieldCheck = (v) =>
  Array.isArray(v) && v.length <= MAX_LIST_ITEMS && v.every((item) => typeof item === 'string' && item.length > 0 && item.length <= MAX_TEXT);

/** The only keys a draft may hold, and what each must look like. Partial input is fine —
 *  an empty string or list just means "not filled in yet". */
const DRAFT_FIELDS: Record<string, FieldCheck> = {
  signupIntent: oneOf(SIGNUP_INTENTS),
  city: text,
  province: text,
  serviceAreas: textList,
  registeredName: text,
  businessType: oneOf(BUSINESS_TYPES),
  category: text,
  contactPerson: text,
  contactMobile: text,
  capabilities: textList,
};

const isStep = (v: unknown): v is DraftStep => STEPS.includes(v as DraftStep);

interface DraftRow {
  step: DraftStep;
  data: Record<string, unknown>;
  updated_at: Date;
}

draftRouter.get('/', authenticate, async (req, res) => {
  // Once there is a business there is nothing left to resume.
  if (req.businessId) {
    res.json(null);
    return;
  }
  const { rows } = await pool.query<DraftRow>('SELECT step, data, updated_at FROM onboarding_drafts WHERE account_id = $1', [
    req.accountId,
  ]);
  const row = rows[0];
  res.json(row ? { step: row.step, data: row.data, updatedAt: row.updated_at.toISOString() } : null);
});

draftRouter.patch('/', authenticate, async (req, res) => {
  if (req.businessId) {
    res.status(409).json({ error: 'Your business was already submitted' });
    return;
  }

  const { step, data } = (req.body ?? {}) as { step?: unknown; data?: unknown };

  if (step !== undefined && !isStep(step)) {
    res.status(400).json({ error: `step must be one of ${STEPS.join(', ')}` });
    return;
  }
  if (data !== undefined && (data === null || typeof data !== 'object' || Array.isArray(data))) {
    res.status(400).json({ error: 'data must be an object' });
    return;
  }
  const patch = (data ?? {}) as Record<string, unknown>;
  for (const [key, value] of Object.entries(patch)) {
    const check = DRAFT_FIELDS[key];
    if (!check) {
      res.status(400).json({ error: `Unknown draft field: ${key}` });
      return;
    }
    if (!check(value)) {
      res.status(400).json({ error: `Invalid value for ${key}` });
      return;
    }
  }

  // `step` only moves when the caller sends one; a first save with no step starts at the first.
  const { rows } = await pool.query<DraftRow>(
    `INSERT INTO onboarding_drafts (account_id, step, data)
     VALUES ($1, COALESCE($2, 'LOCATION'), $3::jsonb)
     ON CONFLICT (account_id) DO UPDATE
       SET step = COALESCE($2, onboarding_drafts.step),
           data = onboarding_drafts.data || $3::jsonb,
           updated_at = now()
     RETURNING step, data, updated_at`,
    [req.accountId, step ?? null, JSON.stringify(patch)],
  );
  const row = rows[0] as DraftRow;
  res.json({ step: row.step, data: row.data, updatedAt: row.updated_at.toISOString() });
});
