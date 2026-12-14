// features/admin/AdminReview.tsx
// One business under review: what it typed on the left, what it uploaded on the right, and the
// decision underneath. Approve and Reject each ask for a second tap, and a rejection needs a
// reason. Once the business has been decided the documents are no longer available and this
// shows the outcome instead of the buttons.
import { useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { color, font, fontSize, layout, lineHeight, radius, space, breakpoint, letterSpacing } from '../../components/ui/tokens';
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
        <Pressable onPress={onBack} accessibilityRole="link">
          <Text style={styles.back}>← Back to the queue</Text>
        </Pressable>

        <View style={{ gap: space.xs }}>
          <Text style={styles.title}>{detail.registeredName}</Text>
          <Text style={styles.subtitle}>Submitted {formatDateTime(detail.submittedAt)}</Text>
        </View>

        <View style={[styles.columns, isWide ? styles.columnsWide : null]}>
          <View style={[styles.card, isWide ? { flex: 1, minWidth: 0 } : null]}>
            <Text style={styles.label}>What they entered</Text>
            <Field label="Registered name" value={detail.registeredName} />
            <Field label="Display name" value={detail.displayName ?? '—'} />
            <Field label="Business type" value={businessTypeLabel(detail.businessType)} />
            <Field label="Industry" value={detail.category} />
            <Field label="Registered location" value={`${detail.city}, ${detail.province}`} />
            <Field label="Contact person" value={detail.contactPerson} />
            <Field label="Mobile" value={detail.contactMobile} mono />
            <Field label="Account email" value={detail.ownerEmail ?? '—'} />
            <Field label="Capabilities" value={detail.capabilities.join(', ') || '—'} />
            <Field label="Service areas" value={detail.serviceAreas.join(', ') || '—'} />
          </View>

          <View style={[styles.card, isWide ? { flex: 1.4, minWidth: 0 } : null]}>
            <Text style={styles.label}>Documents</Text>
            <Text style={styles.hint}>
              Required: {detail.requiredDocuments.map((t) => DOCUMENT_LABEL[t]).join(' and ')}. Check that the name and type on the
              certificate match what was entered.
            </Text>
            {detail.missingDocuments.length > 0 && (
              <Text style={styles.missing}>Missing: {detail.missingDocuments.map((t) => DOCUMENT_SHORT[t]).join(', ')}</Text>
            )}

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

        <View style={styles.decision}>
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

function Field({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={[styles.fieldValue, mono ? { fontFamily: font.monoMedium } : null]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.canvas },
  content: { padding: layout.screenPadding, paddingBottom: space.section, alignItems: 'center' },
  page: { width: '100%', maxWidth: layout.maxWidthWide, gap: space.xxl },
  back: { fontFamily: font.bodyMedium, fontSize: fontSize.sm, color: color.primary },
  title: { fontFamily: font.display, fontSize: fontSize.display, lineHeight: lineHeight.display, letterSpacing: letterSpacing.tight, color: color.ink },
  subtitle: { fontFamily: font.body, fontSize: fontSize.base, color: color.inkMuted },
  columns: { flexDirection: 'column', gap: space.xl },
  columnsWide: { flexDirection: 'row', alignItems: 'flex-start' },
  card: { borderWidth: 1, borderColor: color.border, borderRadius: radius.xl, backgroundColor: color.surface, padding: space.xl, gap: space.md },
  label: { fontFamily: font.mono, fontSize: fontSize.micro, letterSpacing: letterSpacing.label, textTransform: 'uppercase', color: color.primary },
  field: { gap: 2 },
  fieldLabel: { fontFamily: font.body, fontSize: fontSize.sm, color: color.inkMuted },
  fieldValue: { fontFamily: font.bodySemi, fontSize: fontSize.base, lineHeight: lineHeight.base, color: color.ink },
  hint: { fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.inkMuted },
  missing: { fontFamily: font.bodySemi, fontSize: fontSize.sm, color: color.danger },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tab: { borderWidth: 1, borderColor: color.border, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xs },
  tabOn: { borderColor: color.primaryBorder, backgroundColor: color.primaryFaint },
  tabLabel: { fontFamily: font.bodyMedium, fontSize: fontSize.sm, color: color.inkMuted },
  tabLabelOn: { color: color.primary },
  fileMeta: { fontFamily: font.mono, fontSize: fontSize.micro, color: color.inkFaint },
  decision: { borderTopWidth: 1, borderTopColor: color.border, paddingTop: space.xl, gap: space.md },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.md, flexWrap: 'wrap' },
  confirm: { fontFamily: font.body, fontSize: fontSize.base, lineHeight: lineHeight.base, color: color.ink },
  reason: { minHeight: 88, borderWidth: 1, borderColor: color.border, borderRadius: radius.lg, backgroundColor: color.surface, padding: space.md, fontFamily: font.body, fontSize: fontSize.base, color: color.ink, textAlignVertical: 'top' },
  outcome: { fontFamily: font.display, fontSize: fontSize.lg },
  error: { fontFamily: font.body, fontSize: fontSize.sm, color: color.danger },
});
