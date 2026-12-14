// app/admin/system/ai.tsx
// The AI the product uses, and whether it is working. The only AI is an embeddings provider that
// turns capabilities and request text into vectors so the feed can match by meaning; it never
// writes text. Without it the feed still works, on category and service area alone.
// Live: configuration, coverage, last success/failure.
import { useCallback, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { color, font, fontSize, lineHeight, space } from '../../../components/ui/tokens';
import { ErrorState } from '../../../components/ui/ErrorState';
import { SkeletonBlock } from '../../../components/ui/Skeleton';
import { FeedButton } from '../../../features/home-feed/components/FeedButton';
import { AdminPage, KV, Panel, StatusDot } from '../../../features/admin/ui';
import { KpiTile, SegmentedBar } from '../../../features/admin/charts';
import { formatDateTime } from '../../../features/admin/format';
import { getAiStatus, testAiConnection, type AiStatus } from '../../../lib/api/admin';
import { ApiError } from '../../../lib/api/client';

const pct = (embedded: number, total: number) => (total === 0 ? 100 : Math.round((embedded / total) * 100));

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
      <AdminPage title="AI status" wide>
        <ErrorState message={error} onRetry={load} />
      </AdminPage>
    );
  }
  if (!data) {
    return (
      <AdminPage title="AI status" wide>
        <SkeletonBlock height={120} width="100%" />
        <SkeletonBlock height={260} width="100%" />
      </AdminPage>
    );
  }

  const { businesses, openRequirements } = data.coverage;
  const incomplete = businesses.embedded < businesses.total || openRequirements.embedded < openRequirements.total;
  const semantic = data.matching === 'SEMANTIC';
  const s = data.sinceProcessStart;

  return (
    <AdminPage title="AI status" subtitle={data.purpose} wide>
      <View style={styles.row}>
        <KpiTile label="Provider key" value={data.configured ? 'Configured' : 'Missing'} tone={data.configured ? 'ok' : 'bad'} hint={`${data.provider} · ${data.model}`} />
        <KpiTile label="Feed matching" value={semantic ? 'By meaning' : 'Fallback'} tone={semantic ? 'ok' : 'bad'} hint={semantic ? 'Then category and area' : 'Category and service area only'} />
        <KpiTile label="Businesses embedded" value={`${pct(businesses.embedded, businesses.total)}%`} tone={businesses.embedded === businesses.total ? 'ok' : 'bad'} hint={`${businesses.embedded} of ${businesses.total}`} />
        <KpiTile label="Open requests embedded" value={`${pct(openRequirements.embedded, openRequirements.total)}%`} tone={openRequirements.embedded === openRequirements.total ? 'ok' : 'bad'} hint={`${openRequirements.embedded} of ${openRequirements.total}`} />
      </View>

      <View style={styles.row}>
        <Panel title="Provider" style={{ flex: 1, flexBasis: 320, minWidth: 0 }}>
          <StatusDot ok={data.configured} label={data.configured ? 'Key configured' : 'No key configured'} />
          <KV label="Provider" value={data.provider} />
          <KV label="Model" value={data.model} mono />
          {!data.configured && (
            <Text style={styles.note}>Set OPENAI_API_KEY on the server, then run npm run backfill-embeddings. Until then the feed uses the fallback.</Text>
          )}
          <View style={styles.testRow}>
            <FeedButton label={testing ? 'Testing…' : 'Test connection'} variant="outline" disabled={testing || !data.configured} onPress={test} />
            {result && <Text style={[styles.result, { color: result.ok ? color.primary : color.danger }]} accessibilityRole="alert">{result.text}</Text>}
          </View>
        </Panel>
      </View>

      <View style={styles.row}>
        <Panel title="Coverage" subtitle="How much of the data can be matched by meaning" style={{ flex: 2, flexBasis: 480, minWidth: 0 }}>
          <Text style={styles.sub}>Businesses (pending and verified)</Text>
          <SegmentedBar
            segments={[
              { label: 'With an embedding', value: businesses.embedded, fill: color.primary },
              { label: 'Without', value: businesses.total - businesses.embedded, fill: color.danger },
            ]}
          />
          <Text style={styles.sub}>Open requests</Text>
          <SegmentedBar
            segments={[
              { label: 'With an embedding', value: openRequirements.embedded, fill: color.primary },
              { label: 'Without', value: openRequirements.total - openRequirements.embedded, fill: color.danger },
            ]}
          />
          {incomplete && <Text style={styles.note}>Anything without an embedding is matched on category and service area. Run npm run backfill-embeddings to fill the gaps.</Text>}
        </Panel>

        <Panel title="Provider calls" subtitle="Since this server started" style={{ flex: 1, flexBasis: 320, minWidth: 0 }}>
          <KV label="Last success" value={s.lastSuccessAt ? formatDateTime(s.lastSuccessAt) : 'None yet'} tone={s.lastSuccessAt ? 'ok' : undefined} />
          <KV label="Last failure" value={s.lastFailureAt ? formatDateTime(s.lastFailureAt) : 'None'} tone={s.lastFailureAt ? 'bad' : undefined} />
          {s.lastFailure && <Text style={[styles.note, { color: color.danger }]}>{s.lastFailure}</Text>}
        </Panel>
      </View>
    </AdminPage>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xl },
  sub: { fontFamily: font.bodyMedium, fontSize: fontSize.sm, color: color.ink },
  note: { fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.inkMuted },
  testRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.md, marginTop: space.sm },
  result: { flexShrink: 1, fontFamily: font.bodyMedium, fontSize: fontSize.sm },
});
