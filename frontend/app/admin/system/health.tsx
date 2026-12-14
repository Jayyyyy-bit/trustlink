// app/admin/system/health.tsx
// Is the API up, can it reach the database, is the background job running. Each part reports on
// its own, so a failing database doesn't hide that the API is fine.
import { useCallback, useState } from 'react';
import { View, Text } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { color, font, fontSize, space } from '../../../components/ui/tokens';
import { ErrorState } from '../../../components/ui/ErrorState';
import { SkeletonBlock } from '../../../components/ui/Skeleton';
import { FeedButton } from '../../../features/home-feed/components/FeedButton';
import { AdminPage, Card, KV, StatusDot, formatBytesLong, formatDuration } from '../../../features/admin/ui';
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
      <AdminPage title="System health" action={refresh}>
        <ErrorState message={error} onRetry={load} />
      </AdminPage>
    );
  }
  if (!data) {
    return (
      <AdminPage title="System health">
        <SkeletonBlock height={140} width="100%" />
        <SkeletonBlock height={140} width="100%" />
      </AdminPage>
    );
  }

  const db = data.database;
  const job = data.releaseJob;
  const jobOk = job.started && !job.lastError;

  return (
    <AdminPage title="System health" subtitle={`Checked ${formatDateTime(data.checkedAt)}. Figures cover this server process since it started.`} action={refresh}>
      <Card label="API">
        <StatusDot ok={data.api.ok} label={data.api.ok ? 'Operational' : 'Down'} />
        <KV label="Up for" value={formatDuration(data.api.uptimeSeconds)} />
        <KV label="Started" value={formatDateTime(data.api.startedAt)} />
        <KV label="Environment" value={data.api.environment} mono />
        <KV label="Runtime" value={`Node ${data.api.node}`} mono />
      </Card>

      <Card label="Database">
        <StatusDot ok={db.ok} label={db.ok ? 'Connected' : 'Unreachable'} />
        <KV label="Response time" value={`${db.latencyMs} ms`} mono />
        {db.ok ? (
          <View style={{ gap: space.sm }}>
            <KV label="Server" value={db.server || '—'} mono />
            <KV label="Size" value={formatBytesLong(db.sizeBytes)} />
            <KV label="Migrations applied" value={`${db.migrationsApplied}${db.latestMigration ? ` (latest ${db.latestMigration.slice(0, 3)})` : ''}`} />
            <KV label="pgvector" value={db.pgvector ? `v${db.pgvector}` : 'Not installed'} tone={db.pgvector ? undefined : 'bad'} />
            <KV label="Connections" value={`${db.pool.total} open, ${db.pool.idle} idle, ${db.pool.waiting} waiting`} />
          </View>
        ) : (
          <Text style={{ fontFamily: font.body, fontSize: fontSize.sm, color: color.danger }}>{db.error}</Text>
        )}
      </Card>

      <Card label="Background job: releasing sealed quotations">
        <StatusDot ok={jobOk} label={!job.started ? 'Not running' : job.lastError ? 'Last run failed' : 'Running'} />
        <KV label="Schedule" value={job.schedule} />
        <KV label="Last run" value={job.lastRunAt ? formatDateTime(job.lastRunAt) : 'Not yet'} />
        {job.lastDurationMs !== null && <KV label="Last run took" value={`${job.lastDurationMs} ms`} mono />}
        {job.lastError && <KV label="Error" value={job.lastError} tone="bad" />}
      </Card>
    </AdminPage>
  );
}
