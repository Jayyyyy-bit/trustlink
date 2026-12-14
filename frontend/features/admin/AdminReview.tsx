// features/admin/AdminReview.tsx
// One business under review: what it typed on the left, what it uploaded on the right, and the
// decision underneath. Approve and Reject each ask for a second tap, and a rejection needs a
// reason. Once the business has been decided the documents are no longer available and this
// shows the outcome instead of the buttons.
import { useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { ArrowLeft, Check, FileText } from 'lucide-react-native';
import { color, font, fontSize, iconSize, layout, lineHeight, radius, space, breakpoint, letterSpacing } from '../../components/ui/tokens';
import type { ReviewDetail } from '../../lib/api/admin';
import type { DocumentType } from '../../lib/api/documents';
import { FeedButton } from '../home-feed/components/FeedButton';
import { businessTypeLabel } from '../business-profile/format';
import DocumentViewer from './DocumentViewer';
import { DOCUMENT_LABEL, DOCUMENT_SHORT, formatBytes, formatDateTime, formatDay } from './format';

interface Props {
  detail: ReviewDetail;
  busy: boolean;
  error: string | null;
  onBack: () => void;
  onApprove: () => void;
  onReject: (reason: string) => void;
}

export default function AdminReview({ detail, busy, error, onBack, onApprove, onReject }: Props) {
  const { width } = useWindowDimensions();
  const isWide = width >= breakpoint.desktop;
  const pending = detail.status === 'PENDING';
  const [selected, setSelected] = useState<DocumentType | null>(detail.documents[0]?.type ?? null);
  const [mode, setMode] = useState<'idle' | 'approve' | 'reject'>('idle');
  const [reason, setReason] = useState('');
  const doc = detail.documents.find((d) => d.type === selected) ?? null;

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.page}>
        <Pressable onPress={onBack} accessibilityRole="link" style={styles.backRow}>
          <ArrowLeft size={iconSize.md} color={color.primary} strokeWidth={1.75} />
          <Text style={styles.back}>Back to the queue</Text>
        </Pressable>

        <View style={styles.header}>
          <View style={{ flex: 1, flexBasis: 280, gap: space.xs }}>
            <Text style={styles.title}>{detail.registeredName}</Text>
            <Text style={styles.subtitle}>
              {businessTypeLabel(detail.businessType)} · {detail.category} · {detail.city}
            </Text>
            <Text style={styles.submitted}>Submitted {formatDateTime(detail.submittedAt)}</Text>
          </View>
          <View style={[styles.chip, pending ? null : detail.status === 'VERIFIED' ? styles.chipOk : styles.chipBad]}>
            <Text style={[styles.chipLabel, pending ? null : { color: detail.status === 'VERIFIED' ? color.primary : color.danger }]}>
              {pending ? 'Pending review' : detail.status === 'VERIFIED' ? 'Approved' : detail.status === 'REJECTED' ? 'Rejected' : detail.status}
            </Text>
          </View>
        </View>

        {detail.rejections.length > 0 && (
          <View style={styles.history} accessibilityRole="summary">
            <Text style={styles.historyTitle}>
              {pending ? 'Rejected before, now resubmitted' : detail.rejections.length === 1 ? 'Rejected before' : `Rejected ${detail.rejections.length} times`}
            </Text>
            {pending && detail.submissions[0]?.kind === 'RESUBMISSION' && (
              <Text style={styles.historyMeta}>Resubmitted {formatDateTime(detail.submissions[0].at)}. Check that the documents were replaced and now match.</Text>
            )}
            {detail.rejections.map((r) => (
              <View key={r.at} style={styles.historyItem}>
                <Text style={styles.historyReason}>“{r.reason}”</Text>
                <Text style={styles.historyMeta}>
                  {formatDateTime(r.at)} · {r.adminEmail}
                </Text>
              </View>
            ))}
          </View>
        )}

        <View style={[styles.columns, isWide ? styles.columnsWide : null]}>
          <View style={[styles.card, isWide ? { flex: 1, minWidth: 0 } : null]}>
            <Text style={styles.label}>What they entered</Text>
            <Text style={styles.hint}>Compare these with the certificates.</Text>
            <View style={styles.fields}>
              <Field label="Registered name" value={detail.registeredName} />
              <Field label="Display name" value={detail.displayName ?? '—'} />
              <Field label="Business type" value={businessTypeLabel(detail.businessType)} />
              <Field label="Industry" value={detail.category} />
              <Field label="Registered location" value={`${detail.city}, ${detail.province}`} />
              <Field label="Contact person" value={detail.contactPerson} />
              <Field label="Mobile" value={detail.contactMobile} mono />
              <Field label="Account email" value={detail.ownerEmail ?? '—'} />
            </View>
            <View style={styles.divider} />
            <Field label="Capabilities" value={detail.capabilities.join(', ') || '—'} full />
            <Field label="Service areas" value={detail.serviceAreas.join(', ') || '—'} full />
          </View>

          <View style={[styles.card, isWide ? { flex: 1.4, minWidth: 0 } : null]}>
            <Text style={styles.label}>Documents</Text>
            <Text style={styles.hint}>Check that the name and type on the certificate match what was entered.</Text>
            <View style={styles.checklist}>
              {detail.requiredDocuments.map((t) => {
                const missing = detail.missingDocuments.includes(t);
                return (
                  <View key={t} style={styles.checkRow}>
                    {missing ? (
                      <Text style={styles.missingMark}>Missing</Text>
                    ) : (
                      <Check size={iconSize.md} color={color.primary} strokeWidth={2} />
                    )}
                    <Text style={[styles.checkLabel, missing ? { color: color.danger } : null]}>{DOCUMENT_LABEL[t]}</Text>
                  </View>
                );
              })}
            </View>

            {!detail.documentsViewable ? (
              <Text style={styles.hint}>This business has been decided, so its documents can no longer be opened.</Text>
            ) : (
              <>
                <View style={styles.tabs}>
                  {detail.documents.map((d) => (
                    <Pressable
                      key={d.type}
                      onPress={() => setSelected(d.type)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: d.type === selected }}
                      style={[styles.tab, d.type === selected ? styles.tabOn : null]}
                    >
                      <FileText size={iconSize.sm} color={d.type === selected ? color.primary : color.inkMuted} strokeWidth={1.75} />
                      <Text style={[styles.tabLabel, d.type === selected ? styles.tabLabelOn : null]}>{DOCUMENT_SHORT[d.type]}</Text>
                    </Pressable>
                  ))}
                </View>
                {doc ? (
                  <>
                    <Text style={styles.fileMeta}>
                      {doc.filename} · {formatBytes(doc.sizeBytes)} · uploaded {formatDay(doc.uploadedAt)}
                    </Text>
                    <DocumentViewer businessId={detail.id} document={doc} />
                  </>
                ) : (
                  <Text style={styles.hint}>Nothing was uploaded.</Text>
                )}
              </>
            )}
          </View>
        </View>

        <View style={[styles.decision, !pending ? (detail.status === 'VERIFIED' ? styles.decisionOk : styles.decisionBad) : null]}>
          {!pending ? (
            <View style={{ gap: space.xs }}>
              <Text style={[styles.outcome, { color: detail.status === 'VERIFIED' ? color.primary : color.danger }]}>
                {detail.status === 'VERIFIED' ? 'Approved' : detail.status === 'REJECTED' ? 'Rejected' : detail.status}
                {detail.reviewedAt ? ` · ${formatDateTime(detail.reviewedAt)}` : ''}
              </Text>
              {detail.status === 'VERIFIED' && detail.recheckDueAt && (
                <Text style={styles.hint}>Re-check due {formatDay(detail.recheckDueAt)}.</Text>
              )}
              {detail.rejectionReason && <Text style={styles.hint}>Reason: {detail.rejectionReason}</Text>}
            </View>
          ) : mode === 'idle' ? (
            <View style={styles.actions}>
              <FeedButton label="Approve" variant="primary" disabled={busy || detail.missingDocuments.length > 0} onPress={() => setMode('approve')} />
              <FeedButton label="Reject" variant="outline" disabled={busy} onPress={() => setMode('reject')} />
            </View>
          ) : mode === 'approve' ? (
            <View style={{ gap: space.md }}>
              <Text style={styles.confirm}>
                Approve {detail.registeredName}? It becomes verified today and is due for a re-check in twelve months. It can then post and quote.
              </Text>
              <View style={styles.actions}>
                <FeedButton label={busy ? 'Approving…' : 'Confirm approval'} variant="primary" disabled={busy} onPress={onApprove} />
                <FeedButton label="Cancel" variant="text" disabled={busy} onPress={() => setMode('idle')} />
              </View>
            </View>
          ) : (
            <View style={{ gap: space.md }}>
              <Text style={styles.confirm}>Why is {detail.registeredName} being rejected? This is recorded with the decision.</Text>
              <TextInput
                value={reason}
                onChangeText={setReason}
                multiline
                maxLength={1000}
                placeholder="e.g. The name on the DTI certificate does not match the name entered."
                placeholderTextColor={color.inkFaint}
                style={styles.reason}
                accessibilityLabel="Reason for rejection"
              />
              <View style={styles.actions}>
                <FeedButton label={busy ? 'Rejecting…' : 'Confirm rejection'} variant="primary" disabled={busy || reason.trim().length === 0} onPress={() => onReject(reason.trim())} />
                <FeedButton label="Cancel" variant="text" disabled={busy} onPress={() => setMode('idle')} />
              </View>
            </View>
          )}
          {error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
        </View>
      </View>
    </ScrollView>
  );
}

function Field({ label, value, mono = false, full = false }: { label: string; value: string; mono?: boolean; full?: boolean }) {
  return (
    <View style={[styles.field, full ? null : styles.fieldHalf]}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={[styles.fieldValue, mono ? { fontFamily: font.monoMedium } : null]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.canvas },
  content: { padding: layout.screenPadding, paddingBottom: space.section, alignItems: 'center' },
  page: { width: '100%', maxWidth: layout.maxWidthWide, gap: space.xxl },
  backRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: space.sm, minHeight: layout.minTouchTarget },
  back: { fontFamily: font.bodyMedium, fontSize: fontSize.sm, color: color.primary },
  header: { flexDirection: 'row', alignItems: 'flex-start', flexWrap: 'wrap', gap: space.lg },
  history: { borderWidth: 1, borderColor: color.dangerBorder, backgroundColor: color.dangerFaint, borderRadius: radius.xl, padding: space.xl, gap: space.md },
  historyTitle: { fontFamily: font.bodySemi, fontSize: fontSize.md, color: color.danger },
  historyItem: { gap: space.xs, paddingTop: space.md, borderTopWidth: 1, borderTopColor: color.dangerBorder },
  historyReason: { fontFamily: font.body, fontSize: fontSize.base, lineHeight: lineHeight.base, color: color.ink },
  historyMeta: { fontFamily: font.mono, fontSize: fontSize.micro, lineHeight: lineHeight.micro, color: color.inkMuted },
  submitted: { fontFamily: font.mono, fontSize: fontSize.micro, lineHeight: lineHeight.micro, color: color.inkFaint },
  chip: { borderWidth: 1, borderColor: color.border, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xs, backgroundColor: color.surface },
  chipOk: { borderColor: color.primaryBorder, backgroundColor: color.primaryFaint },
  chipBad: { borderColor: color.dangerBorder, backgroundColor: color.dangerFaint },
  chipLabel: { fontFamily: font.bodySemi, fontSize: fontSize.sm, color: color.ink },
  fields: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl, rowGap: space.lg },
  fieldHalf: { flexGrow: 1, flexBasis: layout.factMinWidth, minWidth: 0 },
  divider: { height: 1, backgroundColor: color.borderFaint },
  checklist: { gap: space.sm, paddingVertical: space.xs },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  checkLabel: { flex: 1, fontFamily: font.bodyMedium, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.ink },
  missingMark: { fontFamily: font.monoMedium, fontSize: fontSize.micro, color: color.danger },
  title: { fontFamily: font.display, fontSize: fontSize.display, lineHeight: lineHeight.display, letterSpacing: letterSpacing.tight, color: color.ink },
  subtitle: { fontFamily: font.body, fontSize: fontSize.base, color: color.inkMuted },
  columns: { flexDirection: 'column', gap: space.xl },
  columnsWide: { flexDirection: 'row', alignItems: 'flex-start' },
  card: { borderWidth: 1, borderColor: color.border, borderRadius: radius.xl, backgroundColor: color.surface, padding: space.xl, gap: space.md },
  label: { fontFamily: font.mono, fontSize: fontSize.micro, letterSpacing: letterSpacing.label, textTransform: 'uppercase', color: color.primary },
  field: { gap: space.xs },
  fieldLabel: { fontFamily: font.body, fontSize: fontSize.sm, color: color.inkMuted },
  fieldValue: { fontFamily: font.bodySemi, fontSize: fontSize.base, lineHeight: lineHeight.base, color: color.ink },
  hint: { fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.inkMuted },
  missing: { fontFamily: font.bodySemi, fontSize: fontSize.sm, color: color.danger },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tab: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: layout.minTouchTarget - space.sm, borderWidth: 1, borderColor: color.border, borderRadius: radius.pill, paddingHorizontal: space.md },
  tabOn: { borderColor: color.primaryBorder, backgroundColor: color.primaryFaint },
  tabLabel: { fontFamily: font.bodyMedium, fontSize: fontSize.sm, color: color.inkMuted },
  tabLabelOn: { color: color.primary },
  fileMeta: { fontFamily: font.mono, fontSize: fontSize.micro, color: color.inkFaint },
  decision: { borderWidth: 1, borderColor: color.border, borderRadius: radius.xl, backgroundColor: color.surface, padding: space.xl, gap: space.md },
  decisionOk: { borderColor: color.primaryBorder, backgroundColor: color.primaryFaint },
  decisionBad: { borderColor: color.dangerBorder, backgroundColor: color.dangerFaint },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.md, flexWrap: 'wrap' },
  confirm: { fontFamily: font.body, fontSize: fontSize.base, lineHeight: lineHeight.base, color: color.ink },
  reason: { minHeight: 96, borderWidth: 1, borderColor: color.border, borderRadius: radius.lg, backgroundColor: color.surface, padding: space.md, fontFamily: font.body, fontSize: fontSize.base, color: color.ink, textAlignVertical: 'top' },
  outcome: { fontFamily: font.display, fontSize: fontSize.lg },
  error: { fontFamily: font.body, fontSize: fontSize.sm, color: color.danger },
});
