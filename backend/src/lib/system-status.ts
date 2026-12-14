// src/lib/system-status.ts
// What the admin System pages report about the running process: the release job's last sweep and
// the embeddings provider's last call. Held in memory, so it describes this process since it
// started and resets on restart; it is a health signal, not a log.

export const processStartedAt = new Date();

export const releaseJobStatus: {
  schedule: string;
  lastRunAt: Date | null;
  lastDurationMs: number | null;
  lastError: string | null;
  running: boolean;
  started: boolean;
} = { schedule: 'every 30 seconds', lastRunAt: null, lastDurationMs: null, lastError: null, running: false, started: false };

export const aiCallStatus: {
  lastSuccessAt: Date | null;
  lastFailureAt: Date | null;
  lastFailure: string | null;
} = { lastSuccessAt: null, lastFailureAt: null, lastFailure: null };

/** A provider error reduced to something safe to show: no key-shaped tokens, no response bodies. */
export function safeErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  return raw
    .replace(/sk-[A-Za-z0-9_-]+/g, '[key]')
    .replace(/Bearer\s+\S+/gi, 'Bearer [hidden]')
    .replace(/:\s*\{[\s\S]*$/, '')
    .slice(0, 160);
}

export function recordAiSuccess(): void {
  aiCallStatus.lastSuccessAt = new Date();
}

export function recordAiFailure(err: unknown): void {
  aiCallStatus.lastFailureAt = new Date();
  aiCallStatus.lastFailure = safeErrorMessage(err);
}
