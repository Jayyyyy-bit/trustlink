// features/business-profile/components/ResubmitPanel.tsx
// Shown to the owner of a rejected business: why it was rejected, the documents it can replace, and
// the button that sends it back for review. The reason and the state come from
// GET /businesses/me/verification (lib/api/verification), not from the Business type.
import { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { FileText, TriangleAlert } from 'lucide-react-native';
import { color, font, fontSize, iconSize, lineHeight, radius, space } from '../../../components/ui/tokens';
import { FeedButton } from '../../home-feed/components/FeedButton';
import { readPicked } from '../../onboarding/components/DocumentsScreen';
import { registrationDocSpec, formatFileSize } from '../../onboarding/format';
import { listDocuments, uploadDocument, type DocumentType, type UploadedDocument } from '../../../lib/api/documents';
import { getMyVerification, resubmitBusiness, type MyVerification } from '../../../lib/api/verification';
import { ApiError } from '../../../lib/api/client';
import type { BusinessType } from '../../../lib/types';

export function ResubmitPanel({ businessType, onResubmitted }: { businessType: BusinessType; onResubmitted: () => void }) {
  const [state, setState] = useState<MyVerification | null>(null);
  const [docs, setDocs] = useState<UploadedDocument[]>([]);
  const [busy, setBusy] = useState<DocumentType | 'submit' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    const [v, d] = await Promise.all([getMyVerification(), listDocuments()]);
    setState(v);
    setDocs(d);
  }, []);
  useEffect(() => {
    refresh().catch(() => setError('Could not load your verification details.'));
    return () => abort.current?.abort();
  }, [refresh]);

  if (!state || state.status !== 'REJECTED') return null;

  const reg = registrationDocSpec(businessType);
  const rows: { key: DocumentType; name: string }[] = [
    { key: reg.key, name: reg.name },
    { key: 'BIR', name: 'BIR Form 2303' },
    { key: 'MAYORS_PERMIT', name: "Mayor's permit (optional)" },
  ];

  async function replace(type: DocumentType) {
    setError(null);
    const result = await DocumentPicker.getDocumentAsync({ type: ['image/*', 'application/pdf'], copyToCacheDirectory: true });
    const asset = result.canceled ? null : result.assets[0];
    if (!asset) return;
    setBusy(type);
    try {
      const picked = await readPicked(asset);
      if (typeof picked === 'string') {
        setError(picked);
        return;
      }
      abort.current = new AbortController();
      await uploadDocument(type, picked, () => {}, abort.current.signal);
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "The upload didn't go through. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  }

  async function resubmit() {
    setError(null);
    setBusy('submit');
    try {
      await resubmitBusiness();
      onResubmitted();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not resubmit. Try again.');
      setBusy(null);
    }
  }

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <TriangleAlert size={iconSize.md} color={color.danger} strokeWidth={1.75} />
        <Text style={styles.title}>Your verification was rejected</Text>
      </View>
      {state.rejectionReason ? <Text style={styles.reason}>“{state.rejectionReason}”</Text> : null}
      <Text style={styles.body}>Replace the documents that were wrong, then send your business back for review. Your earlier rejection stays on the record.</Text>

      <View style={{ gap: space.sm }}>
        {rows.map((r) => {
          const doc = docs.find((d) => d.type === r.key);
          return (
            <View key={r.key} style={styles.doc}>
              <FileText size={iconSize.md} color={color.inkMuted} strokeWidth={1.75} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.docName}>{r.name}</Text>
                <Text style={styles.docMeta} numberOfLines={1}>
                  {busy === r.key ? 'Uploading…' : doc ? `${doc.filename} · ${formatFileSize(doc.sizeBytes)}` : 'Not added'}
                </Text>
              </View>
              <Pressable onPress={() => replace(r.key)} disabled={busy !== null} accessibilityRole="button" accessibilityLabel={`${doc ? 'Replace' : 'Add'} ${r.name}`} style={[styles.replace, busy !== null ? { opacity: 0.5 } : null]}>
                <Text style={styles.replaceLabel}>{doc ? 'Replace' : 'Add'}</Text>
              </Pressable>
            </View>
          );
        })}
      </View>

      {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
      {!state.canResubmit && <Text style={styles.body}>Replace at least one document to resubmit.</Text>}
      <View style={{ alignItems: 'flex-start' }}>
        <FeedButton label={busy === 'submit' ? 'Sending…' : 'Resubmit for review'} variant="primary" disabled={!state.canResubmit || busy !== null} onPress={resubmit} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderColor: color.dangerBorder, backgroundColor: color.dangerFaint, borderRadius: radius.lg, padding: space.lg, gap: space.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  title: { fontFamily: font.bodySemi, fontSize: fontSize.md, color: color.danger },
  reason: { fontFamily: font.body, fontSize: fontSize.base, lineHeight: lineHeight.base, color: color.ink },
  body: { fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.inkMuted },
  doc: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: color.surface, borderWidth: 1, borderColor: color.border, borderRadius: radius.lg, padding: space.md },
  docName: { fontFamily: font.bodyMedium, fontSize: fontSize.sm, color: color.ink },
  docMeta: { fontFamily: font.mono, fontSize: fontSize.micro, color: color.inkFaint },
  replace: { paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.md, borderWidth: 1, borderColor: color.primaryBorder },
  replaceLabel: { fontFamily: font.bodySemi, fontSize: fontSize.sm, color: color.primary },
  error: { fontFamily: font.bodyMedium, fontSize: fontSize.sm, color: color.danger },
});
