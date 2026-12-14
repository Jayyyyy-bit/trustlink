// app/admin/index.tsx
// Admin dashboard, real data only. Everything here comes from GET /admin/dashboard/metrics, which
// counts rows on the server: nothing is estimated and nothing is sample data. A chart with nothing
// to draw says so in a line instead of drawing an empty frame. The platform keeps no user-growth,
// revenue or engagement data, so none is shown.
import { useCallback, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { color, font, fontSize, lineHeight, space } from '../../components/ui/tokens';
import { ErrorState } from '../../components/ui/ErrorState';
import { SkeletonBlock } from '../../components/ui/Skeleton';
import { FeedButton } from '../../features/home-feed/components/FeedButton';
import { ReleaseJobBanner } from '../../features/admin/ReleaseJobBanner';
import { AdminPage, Figure, Panel, Segmented } from '../../features/admin/ui';
import { ColumnChart, DonutChart, GroupedBars, KeyLegend, Legend, LineChart } from '../../features/admin/charts';
import { getMetrics, type DashboardMetrics } from '../../lib/api/admin';
import { ApiError } from '../../lib/api/client';
import { plural } from '../../lib/plural';

type Range = 7 | 30 | 90;
const RANGES: Range[] = [7, 30, 90];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 'YYYY-MM-DD' (a UTC day) as 'Dec 14'. */
const dayLabel = (iso: string) => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}`;

function Empty({ children }: { children: string }) {
  return <Text style={styles.empty}>{children}</Text>;
}

export default function AdminDashboardRoute() {
  const router = useRouter();
  const [data, setData] = useState<DashboardMetrics | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState<Range>(30);

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await getMetrics(range));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load the dashboard.');
    }
  }, [range]);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const rangePicker = <Segmented value={range} onChange={setRange} options={RANGES.map((r) => ({ key: r, label: `${r} days` }))} />;

  if (error) {
    return (
      <AdminPage title="Dashboard" wide>
        <ReleaseJobBanner />
        <ErrorState message={error} onRetry={load} />
      </AdminPage>
    );
  }
  if (!data) {
    return (
      <AdminPage title="Dashboard" wide>
        <ReleaseJobBanner />
        <SkeletonBlock height={120} width="100%" />
        <SkeletonBlock height={300} width="100%" />
      </AdminPage>
    );
  }

  const f = data.figures;
  const labels = data.queue.map((d) => dayLabel(d.day));
  const queueHasData = data.queue.some((d) => d.submitted + d.approved + d.rejected > 0);
  const reqHasData = data.requirements.some((d) => d.posted + d.closed > 0);
  const hist = data.quotationsPerRequirement;
  const integrityTotal = data.integrity.valid + data.integrity.flagged;
  const median = f.medianQuotationsPerClosedRequirement;

  return (
    <AdminPage title="Dashboard" subtitle="Counted from the platform's records, as of now. Days are UTC." action={rangePicker} wide>
      <ReleaseJobBanner />
      <Panel title="Right now">
        <View style={styles.figures}>
          <Figure value={f.businesses.pending} label="Businesses pending" />
          <Figure value={f.businesses.verified} label="Businesses verified" outcome />
          <Figure value={f.businesses.rejected} label="Businesses rejected" />
          <Figure value={f.openRequirements} label="Open requirements" />
          <Figure value={f.closedWithNoAward} label="Closed with no award" />
          <Figure value={median === null ? '—' : String(median)} label="Median quotations per closed requirement" />
        </View>
        {f.businesses.pending > 0 && (
          <View style={styles.action}>
            <Text style={styles.text}>{`${plural(f.businesses.pending, 'business', 'businesses')} waiting for review.`}</Text>
            <FeedButton label="Review the queue" variant="primary" onPress={() => router.push('/admin/verification')} />
          </View>
        )}
      </Panel>

      <View style={styles.row}>
        <Panel title="Verification queue" subtitle={`Submitted, approved and rejected per day, last ${range} days`} style={{ flex: 3, flexBasis: 480, minWidth: 0 }}>
          {queueHasData ? (
            <>
              <KeyLegend
                items={[
                  { name: 'Submitted', fill: color.borderStrong },
                  { name: 'Approved', fill: color.primary },
                  { name: 'Rejected', fill: color.danger },
                ]}
              />
              <GroupedBars
                labels={labels}
                series={[
                  { name: 'Submitted', values: data.queue.map((d) => d.submitted), fill: color.borderStrong },
                  { name: 'Approved', values: data.queue.map((d) => d.approved), fill: color.primary },
                  { name: 'Rejected', values: data.queue.map((d) => d.rejected), fill: color.danger },
                ]}
              />
            </>
          ) : (
            <Empty>{`No business was submitted or decided in the last ${range} days.`}</Empty>
          )}
        </Panel>

        <Panel title="Requirements posted and closed" subtitle={`Per day, last ${range} days`} style={{ flex: 2, flexBasis: 360, minWidth: 0 }}>
          {reqHasData ? (
            <>
              <Legend items={[{ name: 'Posted', tone: 'primary' }, { name: 'Closed', tone: 'muted' }]} />
              <LineChart
                labels={labels}
                series={[
                  { name: 'Posted', values: data.requirements.map((d) => d.posted), tone: 'primary' },
                  { name: 'Closed', values: data.requirements.map((d) => d.closed), tone: 'muted' },
                ]}
              />
            </>
          ) : (
            <Empty>{`No requirement was posted or closed in the last ${range} days.`}</Empty>
          )}
        </Panel>
      </View>

      <View style={styles.row}>
        <Panel
          title="Quotations per requirement"
          subtitle={hist.closedRequirements > 0 ? `${plural(hist.closedRequirements, 'closed requirement')}, all time. Withdrawn quotations are not counted.` : 'Closed requirements, all time'}
          style={{ flex: 3, flexBasis: 420, minWidth: 0 }}
        >
          {hist.closedRequirements > 0 ? (
            <ColumnChart showAll labels={hist.buckets.map((b) => b.label)} values={hist.buckets.map((b) => b.count)} />
          ) : (
            <Empty>No requirement has closed yet, so there is nothing to count.</Empty>
          )}
        </Panel>

        <Panel title="Integrity of released quotations" subtitle="All released quotations, all time" style={{ flex: 2, flexBasis: 340, minWidth: 0 }}>
          {integrityTotal > 0 ? (
            <DonutChart
              centerLabel="released"
              parts={[
                { label: 'Valid', value: data.integrity.valid, fill: color.primary },
                { label: 'Flagged', value: data.integrity.flagged, fill: color.danger },
              ]}
            />
          ) : (
            <Empty>No quotation has been released yet.</Empty>
          )}
        </Panel>
      </View>
    </AdminPage>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xl },
  figures: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  action: { gap: space.md, marginTop: space.lg, paddingTop: space.lg, borderTopWidth: 1, borderTopColor: color.borderFaint, alignItems: 'flex-start' },
  text: { fontFamily: font.body, fontSize: fontSize.base, lineHeight: lineHeight.base, color: color.ink },
  empty: { fontFamily: font.body, fontSize: fontSize.base, lineHeight: lineHeight.base, color: color.inkMuted, paddingVertical: space.xl },
});
