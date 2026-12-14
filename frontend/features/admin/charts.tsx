// features/admin/charts.tsx
// Charts for the admin dashboard, drawn from tokens only. Two ink levels carry the data: navy for
// the series that matters, a neutral for the one to compare it with, red only for what is wrong.
// Hover (web) or tap (phone) on any point or bar shows its exact value; every mark also carries an
// accessibility label, so nothing depends on the tooltip.
import { useState } from 'react';
import { View, Text, Pressable, StyleSheet, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, G, Line, Path, Polyline, Rect } from 'react-native-svg';
import { color, font, fontSize, iconSize, letterSpacing, lineHeight, radius, space } from '../../components/ui/tokens';

function useWidth() {
  const [w, setW] = useState(0);
  return { w, onLayout: (e: LayoutChangeEvent) => setW(Math.round(e.nativeEvent.layout.width)) };
}

/** Round the top of a scale up to 1, 2, 5 or 10 × a power of ten, in four steps. */
function scale(max: number): { top: number; step: number } {
  const raw = Math.max(max, 1) / 4;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const m = raw / p;
  const step = (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
  return { top: Math.ceil(Math.max(max, 1) / step) * step, step };
}

// ─── Line / area chart ───────────────────────────────────────────────────────────────────

export interface LineSeries {
  name: string;
  values: number[];
  /** primary = navy with a wash under it; muted = a neutral line to compare against. */
  tone: 'primary' | 'muted';
}

export function LineChart({ labels, series, height = 220 }: { labels: string[]; series: LineSeries[]; height?: number }) {
  const { w, onLayout } = useWidth();
  const [active, setActive] = useState<number | null>(null);
  const n = labels.length;
  const L = 34, R = 10, T = 10, B = 24;
  const plotW = Math.max(w - L - R, 1);
  const plotH = height - T - B;
  const { top, step } = scale(Math.max(...series.flatMap((s) => s.values)));
  const x = (i: number) => L + (n <= 1 ? plotW / 2 : (i * plotW) / (n - 1));
  const y = (v: number) => T + (1 - v / top) * plotH;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const xTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(f * (n - 1)));
  const colW = n <= 1 ? plotW : plotW / (n - 1);
  const stroke = (t: LineSeries['tone']) => (t === 'primary' ? color.primary : color.inkMuted);

  return (
    <View onLayout={onLayout} style={{ height }} accessibilityLabel={`Line chart of ${series.map((s) => s.name).join(' and ')} over ${n} days`}>
      {w > 0 && (
        <>
          <Svg width={w} height={height} style={StyleSheet.absoluteFill}>
            {ticks.map((t) => (
              <Line key={t} x1={L} x2={w - R} y1={y(t)} y2={y(t)} stroke={color.borderFaint} strokeWidth={1} />
            ))}
            {series.map((s) => {
              const pts = s.values.map((v, i) => `${x(i)},${y(v)}`);
              return (
                <G key={s.name}>
                  {s.tone === 'primary' && (
                    <Path d={`M${x(0)},${y(0)} L${pts.join(' L')} L${x(n - 1)},${y(0)} Z`} fill={color.primary} fillOpacity={0.08} />
                  )}
                  <Polyline points={pts.join(' ')} fill="none" stroke={stroke(s.tone)} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                </G>
              );
            })}
            {active !== null && <Line x1={x(active)} x2={x(active)} y1={T} y2={T + plotH} stroke={color.borderStrong} strokeWidth={1} />}
            {series.map((s) => {
              const i = active ?? n - 1;
              return (
                <Circle key={s.name} cx={x(i)} cy={y(s.values[i])} r={4} fill={stroke(s.tone)} stroke={color.surface} strokeWidth={2} />
              );
            })}
          </Svg>

          {ticks.map((t) => (
            <Text key={t} style={[styles.tickAbs, { top: y(t) - 8, left: 0, width: L - 6, textAlign: 'right' }]}>{t}</Text>
          ))}
          {xTicks.map((i) => (
            <Text key={i} style={[styles.tickAbs, { top: height - B + 6, left: Math.min(Math.max(x(i) - 28, 0), w - 56), width: 56, textAlign: 'center' }]}>{labels[i]}</Text>
          ))}

          {/* One transparent column per point: hover on web, tap on a phone. */}
          {labels.map((label, i) => (
            <Pressable
              key={label + i}
              onHoverIn={() => setActive(i)}
              onHoverOut={() => setActive(null)}
              onPressIn={() => setActive(i)}
              accessibilityLabel={`${label}: ${series.map((s) => `${s.name} ${s.values[i]}`).join(', ')}`}
              style={{ position: 'absolute', top: T, height: plotH, left: x(i) - colW / 2, width: colW }}
            />
          ))}

          {active !== null && (
            <View pointerEvents="none" style={[styles.tip, { top: T, left: Math.min(Math.max(x(active) - 80, 0), Math.max(w - 160, 0)) }]}>
              <Text style={styles.tipDate}>{labels[active]}</Text>
              {series.map((s) => (
                <View key={s.name} style={styles.tipRow}>
                  <View style={[styles.key, { backgroundColor: stroke(s.tone) }]} />
                  <Text style={styles.tipValue}>{s.values[active]}</Text>
                  <Text style={styles.tipName}>{s.name}</Text>
                </View>
              ))}
            </View>
          )}
        </>
      )}
    </View>
  );
}

export function Legend({ items }: { items: { name: string; tone: 'primary' | 'muted' }[] }) {
  return (
    <View style={styles.legend}>
      {items.map((it) => (
        <View key={it.name} style={styles.tipRow}>
          <View style={[styles.key, { backgroundColor: it.tone === 'primary' ? color.primary : color.inkMuted }]} />
          <Text style={styles.legendLabel}>{it.name}</Text>
        </View>
      ))}
    </View>
  );
}

// ─── Grouped bars (several counts per day) ───────────────────────────────────────────────

export interface BarSeries {
  name: string;
  values: number[];
  fill: string;
}

/** Side-by-side thin bars per label. Bars are at most 8px wide with a gap between them; the data end is
 *  rounded. Hover or tap a day for exact counts. */
export function GroupedBars({ labels, series, height = 220 }: { labels: string[]; series: BarSeries[]; height?: number }) {
  const { w, onLayout } = useWidth();
  const [active, setActive] = useState<number | null>(null);
  const n = labels.length;
  const L = 34, R = 6, T = 10, B = 24;
  const plotW = Math.max(w - L - R, 1);
  const plotH = height - T - B;
  const { top, step } = scale(Math.max(...series.flatMap((s) => s.values)));
  const colW = plotW / n;
  const k = series.length;
  const barW = Math.max(1, Math.min(8, Math.floor((colW - 2) / k) - 1));
  const groupW = barW * k + (k - 1);
  const y = (v: number) => T + (1 - v / top) * plotH;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const xTicks = Array.from(new Set([0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(f * (n - 1)))));

  return (
    <View onLayout={onLayout} style={{ height }} accessibilityLabel={`Bar chart of ${series.map((s) => s.name).join(', ')} over ${n} days`}>
      {w > 0 && (
        <>
          <Svg width={w} height={height} style={StyleSheet.absoluteFill}>
            {ticks.map((t) => (
              <Line key={t} x1={L} x2={w - R} y1={y(t)} y2={y(t)} stroke={t === 0 ? color.borderStrong : color.borderFaint} strokeWidth={1} />
            ))}
            {active !== null && <Rect x={L + active * colW} y={T} width={colW} height={plotH} fill={color.surfaceSunken} />}
            {labels.map((_, i) =>
              series.map((s, j) => {
                const v = s.values[i];
                if (v <= 0) return null;
                const h = Math.max(plotH * (v / top), 2);
                const bx = L + i * colW + (colW - groupW) / 2 + j * (barW + 1);
                return <Rect key={`${i}-${s.name}`} x={bx} y={T + plotH - h} width={barW} height={h} rx={Math.min(2, barW / 2)} fill={s.fill} />;
              }),
            )}
          </Svg>
          {ticks.map((t) => (
            <Text key={t} style={[styles.tickAbs, { top: y(t) - 8, left: 0, width: L - 6, textAlign: 'right' }]}>{t}</Text>
          ))}
          {xTicks.map((i) => (
            <Text key={i} style={[styles.tickAbs, { top: height - B + 6, left: Math.min(Math.max(L + (i + 0.5) * colW - 28, 0), w - 56), width: 56, textAlign: 'center' }]}>{labels[i]}</Text>
          ))}
          {labels.map((label, i) => (
            <Pressable
              key={label + i}
              onHoverIn={() => setActive(i)}
              onHoverOut={() => setActive(null)}
              onPressIn={() => setActive(i)}
              accessibilityLabel={`${label}: ${series.map((s) => `${s.name} ${s.values[i]}`).join(', ')}`}
              style={{ position: 'absolute', top: T, height: plotH, left: L + i * colW, width: colW }}
            />
          ))}
          {active !== null && (
            <View pointerEvents="none" style={[styles.tip, { top: T, left: Math.min(Math.max(L + (active + 0.5) * colW - 80, 0), Math.max(w - 160, 0)) }]}>
              <Text style={styles.tipDate}>{labels[active]}</Text>
              {series.map((s) => (
                <View key={s.name} style={styles.tipRow}>
                  <View style={[styles.key, { backgroundColor: s.fill }]} />
                  <Text style={styles.tipValue}>{s.values[active]}</Text>
                  <Text style={styles.tipName}>{s.name}</Text>
                </View>
              ))}
            </View>
          )}
        </>
      )}
    </View>
  );
}

export function KeyLegend({ items }: { items: { name: string; fill: string }[] }) {
  return (
    <View style={styles.legend}>
      {items.map((it) => (
        <View key={it.name} style={styles.tipRow}>
          <View style={[styles.key, { backgroundColor: it.fill }]} />
          <Text style={styles.legendLabel}>{it.name}</Text>
        </View>
      ))}
    </View>
  );
}

// ─── Donut ───────────────────────────────────────────────────────────────────────────────

/** Two or more parts of a whole as a ring, the total in the middle, and a labelled row for each part. */
export function DonutChart({ parts, centerLabel }: { parts: { label: string; value: number; fill: string }[]; centerLabel: string }) {
  const size = 150, stroke = 18, r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const total = parts.reduce((a, p) => a + p.value, 0);
  let offset = 0;
  return (
    <View style={styles.donutWrap}>
      <View style={{ width: size, height: size }} accessibilityLabel={parts.map((p) => `${p.label} ${p.value}`).join(', ')}>
        <Svg width={size} height={size}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={color.border} strokeWidth={stroke} fill="none" />
          {parts.filter((p) => p.value > 0).map((p) => {
            const len = (p.value / total) * c;
            const el = (
              <Circle
                key={p.label}
                cx={size / 2}
                cy={size / 2}
                r={r}
                stroke={p.fill}
                strokeWidth={stroke}
                fill="none"
                strokeDasharray={`${Math.max(len - (parts.filter((q) => q.value > 0).length > 1 ? 2 : 0), 0)} ${c}`}
                strokeDashoffset={-offset}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
              />
            );
            offset += len;
            return el;
          })}
        </Svg>
        <View style={styles.donutCenter} pointerEvents="none">
          <Text style={styles.donutTotal}>{total}</Text>
          <Text style={styles.donutLabel}>{centerLabel}</Text>
        </View>
      </View>
      <View style={{ gap: space.sm, flex: 1, minWidth: 140 }}>
        {parts.map((p) => (
          <View key={p.label} style={styles.segRow}>
            <View style={[styles.swatch, { backgroundColor: p.fill }]} />
            <Text style={styles.segLabel}>{p.label}</Text>
            <Text style={styles.segValue}>{p.value}</Text>
            <Text style={styles.segPct}>{total === 0 ? '—' : `${Math.round((p.value / total) * 100)}%`}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// ─── Column chart ────────────────────────────────────────────────────────────────────────

/** `showAll`: every bar carries its value and the full colour (a histogram); otherwise one bar at a time is highlighted. */
export function ColumnChart({ labels, values, height = 200, showAll = false }: { labels: string[]; values: number[]; height?: number; showAll?: boolean }) {
  const [active, setActive] = useState<number | null>(null);
  const { top } = scale(Math.max(...values));
  const shown = active ?? values.length - 1;
  return (
    <View style={{ height }} accessibilityLabel={`Column chart, ${labels.length} periods`}>
      <View style={styles.cols}>
        {values.map((v, i) => (
          <Pressable
            key={labels[i] + i}
            onHoverIn={() => setActive(i)}
            onHoverOut={() => setActive(null)}
            onPressIn={() => setActive(i)}
            accessibilityLabel={`${labels[i]}: ${v}`}
            style={styles.col}
          >
            {(showAll || i === shown) && <Text style={styles.colValue}>{v}</Text>}
            <View style={[styles.bar, { height: `${(v / top) * 100}%`, backgroundColor: showAll || i === shown ? color.primary : color.primaryBorder }]} />
          </Pressable>
        ))}
      </View>
      <View style={styles.baseline} />
      <View style={styles.colLabels}>
        {labels.map((l, i) => (
          <Text key={l + i} style={[styles.tick, { flex: 1, textAlign: 'center' }]}>{l}</Text>
        ))}
      </View>
    </View>
  );
}

// ─── Horizontal bars ─────────────────────────────────────────────────────────────────────

export function BarList({ rows }: { rows: { label: string; value: number }[] }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <View style={{ gap: space.md }}>
      {rows.map((r, i) => (
        <View key={r.label} style={styles.hrow} accessibilityLabel={`${r.label}: ${r.value}`}>
          <Text style={styles.hlabel} numberOfLines={1}>{r.label}</Text>
          <View style={styles.htrack}>
            <View style={[styles.hbar, { width: `${(r.value / max) * 100}%`, backgroundColor: i === 0 ? color.primary : color.primaryBorder }]} />
          </View>
          <Text style={styles.hvalue}>{r.value}</Text>
        </View>
      ))}
    </View>
  );
}

// ─── Segmented bar (parts of a whole) ────────────────────────────────────────────────────

export interface Segment {
  label: string;
  value: number;
  fill: string;
}

export function SegmentedBar({ segments }: { segments: Segment[] }) {
  const total = segments.reduce((a, s) => a + s.value, 0);
  return (
    <View style={{ gap: space.lg }}>
      <View style={styles.seg} accessibilityLabel={segments.map((s) => `${s.label} ${s.value}`).join(', ')}>
        {total === 0 ? (
          <View style={[styles.segPart, { flex: 1, backgroundColor: color.border }]} />
        ) : (
          segments.filter((s) => s.value > 0).map((s) => (
            <View key={s.label} style={[styles.segPart, { flex: s.value, backgroundColor: s.fill }]} />
          ))
        )}
      </View>
      <View style={{ gap: space.sm }}>
        {segments.map((s) => (
          <View key={s.label} style={styles.segRow}>
            <View style={[styles.swatch, { backgroundColor: s.fill }]} />
            <Text style={styles.segLabel}>{s.label}</Text>
            <Text style={styles.segValue}>{s.value}</Text>
            <Text style={styles.segPct}>{total === 0 ? '—' : `${Math.round((s.value / total) * 100)}%`}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// ─── KPI tile ────────────────────────────────────────────────────────────────────────────

export function KpiTile({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string | number;
  hint?: string;
  /** Colours the value: navy when fine, red when not. */
  tone?: 'ok' | 'bad';
}) {
  return (
    <View style={styles.kpi}>
      <Text style={styles.kpiLabel}>{label}</Text>
      <View style={styles.kpiMain}>
        <Text style={[styles.kpiValue, tone === 'ok' ? { color: color.primary } : tone === 'bad' ? { color: color.danger } : null]}>{value}</Text>
      </View>
      <Text style={styles.kpiHint}>{hint ?? ' '}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  donutWrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.xl },
  donutCenter: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  donutTotal: { fontFamily: font.display, fontSize: fontSize.xl, lineHeight: lineHeight.xl, color: color.ink },
  donutLabel: { fontFamily: font.mono, fontSize: fontSize.micro, color: color.inkFaint },
  tickAbs: { position: 'absolute', fontFamily: font.mono, fontSize: fontSize.micro, lineHeight: lineHeight.micro, color: color.inkFaint },
  tick: { fontFamily: font.mono, fontSize: fontSize.micro, lineHeight: lineHeight.micro, color: color.inkFaint },
  tip: { position: 'absolute', width: 160, backgroundColor: color.surface, borderWidth: 1, borderColor: color.border, borderRadius: radius.md, padding: space.md, gap: space.xs },
  tipDate: { fontFamily: font.mono, fontSize: fontSize.micro, color: color.inkMuted },
  tipRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  tipValue: { fontFamily: font.bodySemi, fontSize: fontSize.sm, color: color.ink },
  tipName: { fontFamily: font.body, fontSize: fontSize.sm, color: color.inkMuted },
  key: { width: 12, height: 2, borderRadius: 1 },
  legend: { flexDirection: 'row', gap: space.lg, flexWrap: 'wrap' },
  legendLabel: { fontFamily: font.body, fontSize: fontSize.sm, color: color.inkMuted },
  cols: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  col: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end', gap: space.xs },
  colValue: { fontFamily: font.monoMedium, fontSize: fontSize.micro, color: color.ink },
  bar: { width: '60%', maxWidth: 24, borderTopLeftRadius: radius.sm, borderTopRightRadius: radius.sm },
  baseline: { height: 1, backgroundColor: color.border },
  colLabels: { flexDirection: 'row', paddingTop: space.xs },
  hrow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  hlabel: { width: 108, fontFamily: font.bodyMedium, fontSize: fontSize.sm, color: color.ink },
  htrack: { flex: 1, height: 20, justifyContent: 'center' },
  hbar: { height: 12, borderTopRightRadius: radius.sm, borderBottomRightRadius: radius.sm },
  hvalue: { width: 36, textAlign: 'right', fontFamily: font.monoMedium, fontSize: fontSize.sm, color: color.ink },
  seg: { flexDirection: 'row', height: 14, gap: 2 },
  segPart: { height: 14, borderRadius: radius.sm },
  segRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  swatch: { width: 10, height: 10, borderRadius: 2 },
  segLabel: { flex: 1, fontFamily: font.body, fontSize: fontSize.sm, color: color.inkMuted },
  segValue: { fontFamily: font.bodySemi, fontSize: fontSize.sm, color: color.ink },
  segPct: { width: 40, textAlign: 'right', fontFamily: font.mono, fontSize: fontSize.micro, color: color.inkFaint },
  kpi: { flexGrow: 1, flexBasis: 220, minWidth: 0, backgroundColor: color.surface, borderWidth: 1, borderColor: color.border, borderRadius: radius.xl, padding: space.xl, gap: space.sm },
  kpiLabel: { fontFamily: font.bodyMedium, fontSize: fontSize.sm, color: color.inkMuted },
  kpiMain: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  kpiValue: { fontFamily: font.display, fontSize: fontSize.display, lineHeight: lineHeight.display, letterSpacing: letterSpacing.tight, color: color.ink },
  delta: { fontFamily: font.bodySemi, fontSize: fontSize.sm },
  kpiHint: { fontFamily: font.body, fontSize: fontSize.sm, color: color.inkFaint },
});
