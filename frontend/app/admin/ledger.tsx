// app/admin/ledger.tsx
// Walks the hash chain and says whether it holds. Each entry's hash is recomputed from its stored
// payload and checked against the entry before it, never trusted from the stored value. Read-only:
// there is no repair action, here or in the API.
import { useCallback, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { ShieldAlert, ShieldCheck } from 'lucide-react-native';
import { color, font, fontSize, iconSize, lineHeight, radius, space } from '../../components/ui/tokens';
import { ErrorState } from '../../components/ui/ErrorState';
import { SkeletonBlock } from '../../components/ui/Skeleton';
import { FeedButton } from '../../features/home-feed/components/FeedButton';
import { AdminPage, Panel } from '../../features/admin/ui';
import { KpiTile } from '../../features/admin/charts';
import { formatDateTime } from '../../features/admin/format';
import { verifyLedger, type LedgerBreak, type LedgerReport } from '../../lib/api/admin';
import { ApiError } from '../../lib/api/client';
import { plural } from '../../lib/plural';

const KIND: Record<LedgerBreak['kind'], string> = {
  BROKEN_LINK: 'Broken link',
  HASH_MISMATCH: 'Hash does not match its content',
  PAYLOAD_MISMATCH: 'Payload disagrees with the entry',
};

export default function AdminLedgerRoute() {
  const [report, setReport] = useState<LedgerReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      setReport(await verifyLedger());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not check the ledger.');
    } finally {
      setBusy(false);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      run();
    }, [run]),
  );

  const again = <FeedButton label={busy ? 'Checking…' : 'Verify again'} variant="outline" disabled={busy} onPress={run} />;

  if (error) {
    return (
      <AdminPage title="Ledger integrity" action={again} wide>
        <ErrorState message={error} onRetry={run} />
      </AdminPage>
    );
  }
  if (!report) {
    return (
      <AdminPage title="Ledger integrity" wide>
        <SkeletonBlock height={140} width="100%" />
        <SkeletonBlock height={200} width="100%" />
      </AdminPage>
    );
  }

  const r = report;
  const Icon = r.intact ? ShieldCheck : ShieldAlert;
  const tone = r.intact ? color.primary : color.danger;

  return (
    <AdminPage title="Ledger integrity" subtitle={`Checked ${formatDateTime(r.checkedAt)}. Read-only: nothing here can change the ledger.`} action={again} wide>
      <View style={[styles.verdict, r.intact ? styles.verdictOk : styles.verdictBad]}>
        <Icon size={iconSize.xl} color={tone} strokeWidth={1.5} />
        <View style={{ flex: 1, minWidth: 220, gap: space.xs }}>
          <Text style={[styles.verdictTitle, { color: tone }]}>
            {r.totalEntries === 0 ? 'The ledger is empty' : r.intact ? 'The chain is intact' : 'The chain is broken'}
          </Text>
          <Text style={styles.verdictBody}>
            {r.totalEntries === 0
              ? 'Nothing has been recorded yet, so there is nothing to check.'
              : r.intact
                ? `All ${plural(r.totalEntries, 'entry', 'entries')} link to the one before and none has changed since it was written.`
                : `${plural(r.breakCount, 'break')} found. The first is at entry ${r.firstBreakSequence}; ${plural(r.entriesFromFirstBreak ?? 0, 'entry', 'entries')} from there on build on it and cannot be relied on.`}
          </Text>
        </View>
      </View>

      <View style={styles.row}>
        <KpiTile label="Entries" value={r.totalEntries} hint="In the chain" />
        <KpiTile label="Sequence range" value={r.firstSequence === null ? '—' : `${r.firstSequence}–${r.lastSequence}`} hint={r.sequenceGaps > 0 ? `${plural(r.sequenceGaps, 'number')} skipped` : 'No numbers skipped'} />
        <KpiTile label="Recomputed" value={r.recomputed} tone={r.recomputed === r.totalEntries ? 'ok' : undefined} hint="Hash rebuilt and matched" />
        <KpiTile label="Link checked only" value={r.linkOnly} hint={r.linkOnly > 0 ? 'Written before payloads were stored' : 'None'} />
      </View>

      {r.breaks.length > 0 && (
        <Panel title="Where the chain fails" subtitle={r.breakCount > r.breaks.length ? `Showing the first ${r.breaks.length} of ${r.breakCount}` : undefined}>
          <View style={{ gap: space.md }}>
            {r.breaks.map((b, i) => (
              <View key={`${b.sequence}-${b.kind}-${i}`} style={styles.breakCard}>
                <View style={styles.breakHead}>
                  <Text style={styles.breakSeq}>{`Entry ${b.sequence}`}</Text>
                  <Text style={styles.breakKind}>{KIND[b.kind]}</Text>
                  <Text style={styles.breakType}>{b.type}</Text>
                </View>
                <Text style={styles.breakMessage}>{b.message}</Text>
                {(b.expected || b.found) && (
                  <Text style={styles.hashes}>
                    {b.expected ? `expected ${b.expected}…` : ''}
                    {b.expected && b.found ? '   ' : ''}
                    {b.found ? `found ${b.found}…` : ''}
                  </Text>
                )}
                <Text style={styles.affects}>{`Puts in doubt: ${b.affectedSequences.length === 1 ? 'entry' : 'entries'} ${b.affectedSequences.join(' and ')}`}</Text>
              </View>
            ))}
          </View>
        </Panel>
      )}

      <Panel title="What this checks">
        <Text style={styles.note}>
          Every entry is chained to the one before it. For each, the hash is recomputed from its stored payload and compared with the stored hash, and its previous-hash must equal the stored hash of the entry before. A change to any entry shows up as a mismatch there, or as a broken link at the next one.
        </Text>
        <Text style={styles.note}>
          It cannot show that the newest entries were never removed, or catch someone who rewrote an entry and every later one together. Skipped sequence numbers are normal: they are left behind when an insert is rolled back.
        </Text>
        {r.linkOnly > 0 && (
          <Text style={styles.note}>
            {`${plural(r.linkOnly, 'entry', 'entries')} predate stored payloads, so only their link to the previous entry could be checked.`}
          </Text>
        )}
      </Panel>
    </AdminPage>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xl },
  verdict: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.lg, borderWidth: 1, borderRadius: radius.xl, padding: space.xl },
  verdictOk: { borderColor: color.primaryBorder, backgroundColor: color.primaryFaint },
  verdictBad: { borderColor: color.dangerBorder, backgroundColor: color.dangerFaint },
  verdictTitle: { fontFamily: font.display, fontSize: fontSize.xl, lineHeight: lineHeight.xl },
  verdictBody: { fontFamily: font.body, fontSize: fontSize.base, lineHeight: lineHeight.base, color: color.ink },
  breakCard: { borderWidth: 1, borderColor: color.dangerBorder, backgroundColor: color.dangerFaint, borderRadius: radius.lg, padding: space.lg, gap: space.xs },
  breakHead: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: space.md },
  breakSeq: { fontFamily: font.display, fontSize: fontSize.md, color: color.danger },
  breakKind: { fontFamily: font.bodySemi, fontSize: fontSize.sm, color: color.ink },
  breakType: { fontFamily: font.mono, fontSize: fontSize.micro, color: color.inkMuted },
  breakMessage: { fontFamily: font.body, fontSize: fontSize.base, lineHeight: lineHeight.base, color: color.ink },
  hashes: { fontFamily: font.mono, fontSize: fontSize.micro, color: color.inkMuted },
  affects: { fontFamily: font.bodyMedium, fontSize: fontSize.sm, color: color.danger },
  note: { fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.inkMuted },
});
