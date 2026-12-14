// features/onboarding/components/DocumentUploadRow.tsx

import { View, Text, Pressable, StyleSheet } from 'react-native';
import { X, FileText } from 'lucide-react-native';
import { font, fontSize, iconSize, letterSpacing, lineHeight, space, radius, color } from '../../../components/ui/tokens';
import { sharedStyles } from '../sharedStyles';
import { formatFileSize } from '../format';
import type { UploadedDocument } from '../../../lib/api/documents';

/** Where one document is: nothing yet, on its way, on the server, or failed. */
export type DocumentSlot =
  | { status: 'uploading'; progress: number; filename: string; mimeType: string; sizeBytes: number }
  | { status: 'done'; document: UploadedDocument; filename: string; mimeType: string; sizeBytes: number; removing?: boolean }
  | { status: 'error'; message: string };

const kindLabel = (mimeType: string) => (mimeType === 'application/pdf' ? 'PDF' : 'Photo');

function XGlyph({ tone }: { tone: string }) {
  return <X size={iconSize.sm} color={tone} strokeWidth={1.75} />;
}

export function DocumentUploadRow({
  name,
  help,
  required,
  slot,
  onPick,
  onRemove,
}: {
  name: string;
  help: string;
  required: boolean;
  slot: DocumentSlot | undefined;
  onPick: () => void;
  onRemove: () => void;
}) {
  return (
    <View>
      <View style={styles.cardHeaderRow}>
        <Text style={sharedStyles.fieldLabel}>{name}</Text>
        <View style={[styles.tag, required ? styles.tagRequired : styles.tagOptional]}>
          <Text style={[styles.tagLabel, required ? styles.tagLabelRequired : styles.tagLabelOptional]}>{required ? 'Required' : 'Optional'}</Text>
        </View>
      </View>
      <Text style={sharedStyles.fieldCaption}>{help}</Text>

      {slot?.status === 'uploading' || slot?.status === 'done' ? (
        <View style={styles.docFileCard}>
          <View style={styles.docFileIcon}>
            <FileText size={iconSize.md} color={color.inkMuted} strokeWidth={1.75} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.docFileName} numberOfLines={1}>{slot.filename}</Text>
            {slot.status === 'uploading' ? (
              <>
                <View style={styles.progressTrack} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(slot.progress * 100) }}>
                  <View style={[styles.progressFill, { width: `${Math.round(slot.progress * 100)}%` }]} />
                </View>
                <Text style={styles.docFileMeta}>Uploading · {Math.round(slot.progress * 100)}% of {formatFileSize(slot.sizeBytes)}</Text>
              </>
            ) : (
              <Text style={styles.docFileMeta}>{kindLabel(slot.mimeType)} · {formatFileSize(slot.sizeBytes)} · uploaded</Text>
            )}
          </View>
          {slot.status === 'uploading' ? (
            <Pressable onPress={onRemove} hitSlop={8} accessibilityRole="button" accessibilityLabel="Cancel upload">
              <Text style={styles.docCancelLabel}>Cancel</Text>
            </Pressable>
          ) : (
            <Pressable onPress={onRemove} disabled={slot.removing} style={[styles.docFileRemove, slot.removing ? { opacity: 0.4 } : null]} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Remove ${slot.filename}`}>
              <XGlyph tone={color.inkFaint} />
            </Pressable>
          )}
        </View>
      ) : (
        <>
          {slot?.status === 'error' && (
            <Text style={styles.docError} accessibilityRole="alert">{slot.message}</Text>
          )}
          <Pressable onPress={onPick} style={styles.docAddButton}>
            <Text style={styles.docAddButtonLabel}>{slot?.status === 'error' ? 'Choose a different file' : '+ Add a PDF or photo'}</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  cardHeaderRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm, flexWrap: 'wrap' },

  tag: { borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: space.sm, paddingVertical: 2 },
  tagRequired: { borderColor: color.primaryBorder },
  tagOptional: { borderColor: color.border },
  tagLabel: { fontFamily: font.mono, fontSize: 9, letterSpacing: letterSpacing.label, textTransform: 'uppercase' },
  tagLabelRequired: { color: color.primary },
  tagLabelOptional: { color: color.inkFaint },

  docAddButton: { marginTop: space.sm, alignSelf: 'flex-start', borderWidth: 1, borderStyle: 'dashed', borderColor: color.primaryBorder, backgroundColor: color.primaryFaint, borderRadius: radius.lg, paddingHorizontal: space.md, paddingVertical: space.sm },
  docAddButtonLabel: { fontFamily: font.bodySemi, fontSize: fontSize.sm, color: color.primary },
  docFileCard: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.sm, borderWidth: 1, borderColor: color.border, borderRadius: radius.lg, padding: space.sm },
  docFileIcon: { width: 32, height: 32, borderRadius: radius.md, backgroundColor: color.surfaceSunken, alignItems: 'center', justifyContent: 'center' },
  docFileName: { fontFamily: font.bodyMedium, fontSize: fontSize.sm, color: color.ink },
  docFileMeta: { marginTop: 2, fontFamily: font.mono, fontSize: 10, color: color.inkFaint },
  progressTrack: { marginTop: space.xs, height: 4, borderRadius: radius.pill, backgroundColor: color.border, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: radius.pill, backgroundColor: color.primary },
  docCancelLabel: { fontFamily: font.bodyMedium, fontSize: fontSize.sm, color: color.inkMuted },
  docError: { marginTop: space.sm, fontFamily: font.bodyMedium, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.danger },
  docFileRemove: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
});
