// src/app.ts
// The Express app itself.

import cors from 'cors';
import express, { type Express } from 'express';
import { corsOptions } from './lib/session-transport';
import { adminRouter } from './routes/admin';
import { authRouter } from './routes/auth';
import { businessesRouter } from './routes/businesses';
import { documentsRouter } from './routes/documents';
import { draftRouter } from './routes/draft';
import { meRouter } from './routes/me';
import { requirementsRouter } from './routes/requirements';
import { quotationsRouter } from './routes/quotations';

export function createApp(): Express {
  const app = express();
  // The frontend (Expo web) runs on its own origin and calls this API directly. Its refresh
  // token is a cookie, so only known origins are allowed (see src/lib/session-transport.ts).
  app.use(cors(corsOptions));
  app.use(express.json());
  app.use('/auth', authRouter);
  // Every route mounted below applies `authenticate` (and, where noted, `requireVerifiedBusiness`)
  // itself, per-route, in src/routes/*.ts.
  app.use('/me', meRouter);
  app.use('/admin', adminRouter);
  // Before businessesRouter, whose GET /:id would otherwise take "documents" or "draft" for an id.
  app.use('/businesses/documents', documentsRouter);
  app.use('/businesses/draft', draftRouter);
  app.use('/businesses', businessesRouter);
  app.use('/requirements', requirementsRouter);
  app.use('/quotations', quotationsRouter);
  return app;
}
