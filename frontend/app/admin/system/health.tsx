// app/admin/system/health.tsx
// Is the API up, can it reach the database, is the background job running. Each part reports on
// its own, so a failing database doesn't hide that the API is fine. Live: every status and figure.
import { useCallback, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { color, font, fontSize, lineHeight, radius, space } from '../../../components/ui/tokens';
import { ErrorState } from '../../../components/ui/ErrorState';
import { SkeletonBlock } from '../../../components/ui/Skeleton';
import { FeedButton } from '../../../features/home-feed/components/FeedButton';
import { AdminPage, KV, Panel, StatusDot, formatBytesLong, formatDuration } from '../../../features/admin/ui';
import { formatDateTime } from '../../../features/admin/format';
import { getSystemHealth, type SystemHealth } from '../../../lib/api/admin';
import { ApiError } from '../../../lib/api/client';

export default function SystemHealthRoute() {
  const [data, setData] = useState<SystemHealth | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      setData(await getSystemHealth());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reach the server.');
    } finally {
      setBusy(false);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const refresh = <FeedButton label={busy ? 'Checking…' : 'Check again'} variant="outline" disabled={busy} onPress={load} />;

  if (error) {
    return (
      <AdminPage title="System health" action={refresh} wide>
        <ErrorState message={error} onRetry={load} />
      </AdminPage>
    );
  }
  if (!data) {
    return (
      <AdminPage title="System health" wide>
        <SkeletonBlock height={120} width="100%" />
        <SkeletonBlock height={260} width="100%" />
      </AdminPage>
    );
  }

  const db = data.database;
  const job = data.releaseJob;
  const jobTone: Tone = job.started && !job.stalled && !job.lastError ? 'ok' : 'bad';
  const lastRun = job.lastRunAt ? `last run ${formatDateTime(job.lastRunAt)}` : 'has not run yet';
  const jobDetail = !job.started
    ? 'Not scheduled. Sealed quotations will not open until it is running.'
    : job.stalled
      ? `Scheduled ${job.schedule}, but it has stopped: ${lastRun}. Sealed quotations are not opening.`
      : job.lastError
        ? `Scheduled ${job.schedule}; ${lastRun}, and that run failed: ${job.lastError}`
        : `Scheduled ${job.schedule}; ${lastRun}`;

  const emb = data.embeddings;
  const embedding: { tone: Tone; detail: string } =
    emb.state === 'WORKING'
      ? { tone: 'ok', detail: `Key configured and working. Last success ${emb.lastSuccessAt ? formatDateTime(emb.lastSuccessAt) : ''}` }
      : emb.state === 'FAILING'
        ? { tone: 'bad', detail: `Key configured, but the last call failed${emb.lastFailure ? `: ${emb.lastFailure}` : ''}. The feed is matching on category and area.` }
        : emb.state === 'UNTESTED'
          ? { tone: 'neutral', detail: 'Key configured, not called yet since the server started. Test it on the AI status page.' }
          : { tone: 'neutral', detail: 'No key configured. The feed is matching on category and service area only.' };

  const pending = db.ok ? db.pendingMigrations : undefined;
  const migrations: { tone: Tone; detail: string } = !db.ok
    ? { tone: 'bad', detail: 'Cannot check: the database is not reachable.' }
    : pending === null || pending === undefined
      ? { tone: 'neutral', detail: `${db.migrationsApplied} applied. This server cannot see the migration files to compare.` }
      : pending.length === 0
        ? { tone: 'ok', detail: `None pending, ${db.migrationsApplied} applied` }
        : { tone: 'bad', detail: `${pending.length} pending: ${pending.slice(0, 3).join(', ')}${pending.length > 3 ? '…' : ''}. Run npm run migrate.` };

  return (
    <AdminPage title="System health" subtitle={`Checked ${formatDateTime(data.checkedAt)}. Figures cover this server process since it started.`} action={refresh} wide>
      <Panel title="System status">
        <StatusLine
          tone={db.ok ? 'ok' : 'bad'}
          label="Database"
          detail={db.ok ? `Reachable, answered in ${db.latencyMs} ms` : `Not reachable: ${db.error}`}
        />
        <StatusLine
          tone={jobTone}
          label="Release job"
          emphasis={jobTone === 'bad'}
          detail={jobDetail}
        />
        <StatusLine tone={embedding.tone} label="Embeddings" detail={embedding.detail} />
        <StatusLine tone={migrations.tone} label="Migrations" detail={migrations.detail} />
      </Panel>

      <View style={styles.row}>
        <Panel title="Database" style={{ flex: 1, flexBasis: 320, minWidth: 0 }}>
          <StatusDot ok={db.ok} label={db.ok ? 'Connected' : 'Unreachable'} />
          <KV label="Response time" value={`${db.latencyMs} ms`} mono />
          {db.ok ? (
            <View style={{ gap: space.sm }}>
              <KV label="Server" value={db.server || '—'} mono />
              <KV label="Size" value={formatBytesLong(db.sizeBytes)} />
              <KV label="pgvector" value={db.pgvector ? `v${db.pgvector}` : 'Not installed'} tone={db.pgvector ? undefined : 'bad'} />
              <KV label="Connections" value={`${db.pool.total} open, ${db.pool.idle} idle, ${db.pool.waiting} waiting`} />
            </View>
          ) : (
            <Text style={{ fontFamily: font.body, fontSize: fontSize.sm, color: color.danger }}>{db.error}</Text>
          )}
        </Panel>
      </View>

      <View style={styles.row}>
        <Panel title="API" style={{ flex: 1, flexBasis: 320, minWidth: 0 }}>
          <StatusDot ok={data.api.ok} label={data.api.ok ? 'Operational' : 'Down'} />
          <KV label="Up for" value={formatDuration(data.api.uptimeSeconds)} />
          <KV label="Started" value={formatDateTime(data.api.startedAt)} />
          <KV label="Environment" value={data.api.environment} mono />
          <KV label="Runtime" value={`Node ${data.api.node}`} mono />
        </Panel>

        <Panel title="Background job" subtitle="Releases sealed quotations when a request closes" style={{ flex: 1, flexBasis: 320, minWidth: 0 }}>
          <StatusDot ok={jobTone === 'ok'} label={!job.started ? 'Not scheduled' : job.stalled ? 'Stopped' : job.lastError ? 'Last run failed' : 'Running'} />
          <KV label="Schedule" value={job.schedule} />
          <KV label="Last run" value={job.lastRunAt ? formatDateTime(job.lastRunAt) : 'Not yet'} />
          {job.lastDurationMs !== null && <KV label="Last run took" value={`${job.lastDurationMs} ms`} mono />}
          {job.lastError && <KV label="Error" value={job.lastError} tone="bad" />}
        </Panel>
      </View>
    </AdminPage>
  );
}

type Tone = 'ok' | 'bad' | 'neutral';

/** One line of the status block: a dot, what it is, and the plain-words state. */
function StatusLine({ tone, label, detail, emphasis = false }: { tone: Tone; label: string; detail: string; emphasis?: boolean }) {
  const dot = tone === 'ok' ? color.primary : tone === 'bad' ? color.danger : color.inkFaint;
  return (
    <View style={[styles.line, emphasis ? styles.lineBad : null]} accessible accessibilityLabel={`${label}: ${detail}`}>
      <View style={[styles.lineDot, { backgroundColor: dot }]} />
      <Text style={styles.lineLabel}>{label}</Text>
      <Text style={[styles.lineDetail, tone === 'bad' ? { color: color.danger } : null]}>{detail}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'flex-start', flexWrap: 'wrap', gap: space.md, paddingVertical: space.sm, paddingHorizontal: space.md, borderRadius: radius.md },
  lineBad: { backgroundColor: color.dangerFaint, borderWidth: 1, borderColor: color.dangerBorder },
  lineDot: { width: 10, height: 10, borderRadius: 5, marginTop: 5 },
  lineLabel: { width: 110, fontFamily: font.bodySemi, fontSize: fontSize.base, lineHeight: lineHeight.base, color: color.ink },
  lineDetail: { flex: 1, flexBasis: 260, fontFamily: font.body, fontSize: fontSize.base, lineHeight: lineHeight.base, color: color.ink },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xl },
});
