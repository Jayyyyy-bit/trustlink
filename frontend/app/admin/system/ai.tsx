// app/admin/system/ai.tsx
// The AI the product uses, and whether it is working. The only AI is an embeddings provider that
// turns capabilities and request text into vectors so the feed can match by meaning; it never
// writes text. Without it the feed still works, on category and service area alone.
import { useCallback, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { color, font, fontSize, lineHeight, radius, space } from '../../../components/ui/tokens';
import { ErrorState } from '../../../components/ui/ErrorState';
import { SkeletonBlock } from '../../../components/ui/Skeleton';
import { FeedButton } from '../../../features/home-feed/components/FeedButton';
import { AdminPage, Card, KV, StatusDot } from '../../../features/admin/ui';
import { formatDateTime } from '../../../features/admin/format';
import { getAiStatus, testAiConnection, type AiStatus } from '../../../lib/api/admin';
import { ApiError } from '../../../lib/api/client';

function Coverage({ label, total, embedded }: { label: string; total: number; embedded: number }) {
  const pct = total === 0 ? 100 : Math.round((embedded / total) * 100);
  return (
    <View style={{ gap: space.xs }}>
      <View style={styles.coverageHead}>
        <Text style={styles.coverageLabel}>{label}</Text>
        <Text style={styles.coverageValue}>{embedded} of {total}</Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct}%`, backgroundColor: pct === 100 ? color.primary : color.danger }]} />
      </View>
    </View>
  );
}

export default function AiStatusRoute() {
  const [data, setData] = useState<AiStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await getAiStatus());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load AI status.');
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function test() {
    setTesting(true);
    setResult(null);
    try {
      const r = await testAiConnection();
      setResult(r.ok ? { ok: true, text: `Working. The provider answered in ${r.latencyMs} ms.` } : { ok: false, text: r.error ?? 'The provider did not answer.' });
      load();
    } catch (err) {
      setResult({ ok: false, text: err instanceof ApiError ? err.message : 'Could not run the test.' });
    } finally {
      setTesting(false);
    }
  }

  if (error) {
    return (
      <AdminPage title="AI status">
        <ErrorState message={error} onRetry={load} />
      </AdminPage>
    );
  }
  if (!data) {
    return (
      <AdminPage title="AI status">
        <SkeletonBlock height={160} width="100%" />
      </AdminPage>
    );
  }

  const { businesses, openRequirements } = data.coverage;
  const incomplete = businesses.embedded < businesses.total || openRequirements.embedded < openRequirements.total;
  const s = data.sinceProcessStart;

  return (
    <AdminPage title="AI status" subtitle={data.purpose}>
      <Card label="Provider">
        <StatusDot ok={data.configured} label={data.configured ? 'Key configured' : 'No key configured'} />
        <KV label="Provider" value={data.provider} />
        <KV label="Model" value={data.model} mono />
        <KV label="Feed matching" value={data.matching === 'SEMANTIC' ? 'By meaning, then category and area' : 'Category and service area only'} tone={data.matching === 'SEMANTIC' ? 'ok' : 'bad'} />
        {!data.configured && (
          <Text style={styles.note}>Set OPENAI_API_KEY on the server, then run npm run backfill-embeddings. Until then the feed uses the fallback.</Text>
        )}
        <View style={styles.testRow}>
          <FeedButton label={testing ? 'Testing…' : 'Test connection'} variant="outline" disabled={testing || !data.configured} onPress={test} />
          {result && <Text style={[styles.result, { color: result.ok ? color.primary : color.danger }]}>{result.text}</Text>}
        </View>
      </Card>

      <Card label="Coverage">
        <Coverage label="Businesses with an embedding (pending and verified)" total={businesses.total} embedded={businesses.embedded} />
        <Coverage label="Open requests with an embedding" total={openRequirements.total} embedded={openRequirements.embedded} />
        {incomplete && <Text style={styles.note}>Anything without an embedding is matched on category and service area. Run npm run backfill-embeddings to fill the gaps.</Text>}
      </Card>

      <Card label="Provider calls since this server started">
        <KV label="Last success" value={s.lastSuccessAt ? formatDateTime(s.lastSuccessAt) : 'None yet'} tone={s.lastSuccessAt ? 'ok' : undefined} />
        <KV label="Last failure" value={s.lastFailureAt ? formatDateTime(s.lastFailureAt) : 'None'} tone={s.lastFailureAt ? 'bad' : undefined} />
        {s.lastFailure && <Text style={[styles.note, { color: color.danger }]}>{s.lastFailure}</Text>}
      </Card>
    </AdminPage>
  );
}

const styles = StyleSheet.create({
  coverageHead: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
  coverageLabel: { flex: 1, fontFamily: font.body, fontSize: fontSize.sm, color: color.inkMuted },
  coverageValue: { fontFamily: font.monoMedium, fontSize: fontSize.sm, color: color.ink },
  track: { height: 6, borderRadius: radius.pill, backgroundColor: color.border, overflow: 'hidden' },
  fill: { height: 6, borderRadius: radius.pill },
  note: { fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.inkMuted },
  testRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.md, marginTop: space.sm },
  result: { flexShrink: 1, fontFamily: font.bodyMedium, fontSize: fontSize.sm },
});
