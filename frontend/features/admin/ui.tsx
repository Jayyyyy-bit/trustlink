// features/admin/ui.tsx
// Small pieces shared by the admin pages: the page frame, a titled card, label/value rows and the
// status dot. Tokens only, same as the rest of the app.
import type { ReactNode } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { color, font, fontSize, layout, letterSpacing, lineHeight, radius, space } from '../../components/ui/tokens';

export function AdminPage({ title, subtitle, action, children }: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.page}>
        <View style={styles.titleRow}>
          <View style={{ flex: 1, minWidth: 220, gap: space.xs }}>
            <Text style={styles.title}>{title}</Text>
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          </View>
          {action}
        </View>
        {children}
      </View>
    </ScrollView>
  );
}

export function Card({ label, children, style }: { label?: string; children: ReactNode; style?: object }) {
  return (
    <View style={[styles.card, style]}>
      {label ? <Text style={styles.cardLabel}>{label}</Text> : null}
      {children}
    </View>
  );
}

export function KV({ label, value, mono = false, tone }: { label: string; value: string; mono?: boolean; tone?: 'ok' | 'bad' }) {
  return (
    <View style={styles.kv}>
      <Text style={styles.kvLabel}>{label}</Text>
      <Text style={[styles.kvValue, mono ? { fontFamily: font.monoMedium } : null, tone === 'ok' ? { color: color.primary } : tone === 'bad' ? { color: color.danger } : null]}>{value}</Text>
    </View>
  );
}

/** Navy for working, red for not; never a third colour. */
export function StatusDot({ ok, label }: { ok: boolean; label: string }) {
  const c = ok ? color.primary : color.danger;
  return (
    <View style={styles.dotRow}>
      <View style={[styles.dot, { backgroundColor: c }]} />
      <Text style={[styles.dotLabel, { color: c }]}>{label}</Text>
    </View>
  );
}

export function Figure({ value, label, outcome = false }: { value: string | number; label: string; outcome?: boolean }) {
  return (
    <View style={styles.figure}>
      <Text style={[styles.figureValue, outcome ? { color: color.primary } : null]}>{value}</Text>
      <Text style={styles.figureLabel}>{label}</Text>
    </View>
  );
}

export function formatDuration(seconds: number): string {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return `${seconds}s`;
}

export function formatBytesLong(bytes: number): string {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(2)} GB`;
  if (bytes >= 1e6) return `${(bytes / 1e6).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1e3))} KB`;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.canvas },
  content: { padding: layout.screenPadding, paddingBottom: space.section, alignItems: 'center' },
  page: { width: '100%', maxWidth: layout.maxWidthWide, gap: space.xxl },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', flexWrap: 'wrap', gap: space.lg },
  title: { fontFamily: font.display, fontSize: fontSize.display, lineHeight: lineHeight.display, letterSpacing: letterSpacing.tight, color: color.ink },
  subtitle: { fontFamily: font.body, fontSize: fontSize.base, lineHeight: lineHeight.base, color: color.inkMuted },
  card: { borderWidth: 1, borderColor: color.border, borderRadius: radius.xl, backgroundColor: color.surface, padding: space.xl, gap: space.sm },
  cardLabel: { fontFamily: font.mono, fontSize: fontSize.micro, letterSpacing: letterSpacing.label, textTransform: 'uppercase', color: color.primary, marginBottom: space.xs },
  kv: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space.md },
  kvLabel: { fontFamily: font.body, fontSize: fontSize.sm, color: color.inkMuted },
  kvValue: { flexShrink: 1, fontFamily: font.bodySemi, fontSize: fontSize.base, color: color.ink, textAlign: 'right' },
  dotRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  dotLabel: { fontFamily: font.bodySemi, fontSize: fontSize.base },
  figure: { flexGrow: 1, minWidth: 130, backgroundColor: color.surfaceSunken, borderRadius: radius.md, paddingHorizontal: space.lg, paddingVertical: space.lg },
  figureValue: { fontFamily: font.display, fontSize: fontSize.display, lineHeight: lineHeight.display, letterSpacing: letterSpacing.tight, color: color.ink },
  figureLabel: { marginTop: space.xs, fontFamily: font.body, fontSize: fontSize.sm, color: color.inkMuted },
});
