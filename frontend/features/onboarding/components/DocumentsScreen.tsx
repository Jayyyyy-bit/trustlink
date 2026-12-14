// features/onboarding/components/DocumentsScreen.tsx
// Each file is uploaded as soon as it is picked (backend: POST /businesses/documents), so
// by the time Submit is pressed the documents are already on the server and this step only
// has to check that the required ones are there. Removing one deletes it from the server.

import { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { font, fontSize, lineHeight, space, color } from '../../../components/ui/tokens';
import {
  ACCEPTED_DOCUMENT_HINT,
  MAX_DOCUMENT_BYTES,
  deleteDocument,
  listDocuments,
  resolveDocumentMimeType,
  uploadDocument,
  type DocumentType,
  type PickedDocument,
  type UploadedDocument,
} from '../../../lib/api/documents';
import { ApiError } from '../../../lib/api/client';
import { registrationDocSpec, listOut, formatFileSize } from '../format';
import type { DocumentsProps } from '../types';
import { ScreenTitle } from './ScreenTitle';
import { SummaryBanner } from './SummaryBanner';
import { FormSection } from './FormSection';
import { FormDivider } from './FormDivider';
import { DocumentUploadRow, type DocumentSlot } from './DocumentUploadRow';

const MAX_MB = MAX_DOCUMENT_BYTES / 1024 / 1024;

/** The file the picker returned, read into memory and checked, or the reason it can't be used. */
export async function readPicked(asset: DocumentPicker.DocumentPickerAsset): Promise<PickedDocument | string> {
  const mimeType = resolveDocumentMimeType(asset.name, asset.mimeType);
  if (!mimeType) return `${asset.name} isn't a PDF or an image. Choose a ${ACCEPTED_DOCUMENT_HINT.split(',')[0]} file or a photo.`;
  if (asset.size !== undefined && asset.size > MAX_DOCUMENT_BYTES) {
    return `${asset.name} is ${formatFileSize(asset.size)}. The limit is ${MAX_MB} MB.`;
  }
  const blob = asset.file ?? (await (await fetch(asset.uri)).blob());
  if (blob.size === 0) return `${asset.name} is empty.`;
  if (blob.size > MAX_DOCUMENT_BYTES) return `${asset.name} is ${formatFileSize(blob.size)}. The limit is ${MAX_MB} MB.`;
  return { name: asset.name, mimeType, sizeBytes: blob.size, blob };
}

function uploadedSlot(doc: UploadedDocument): DocumentSlot {
  return { status: 'done', filename: doc.filename, mimeType: doc.mimeType, sizeBytes: doc.sizeBytes, document: doc };
}

export function DocumentsScreen({ business, onSubmit, reportContinue }: DocumentsProps & { reportContinue: (fn: () => void) => void }) {
  const regSpec = registrationDocSpec(business.businessType);
  const [slots, setSlots] = useState<Partial<Record<DocumentType, DocumentSlot>>>({});
  const [attempted, setAttempted] = useState(false);
  const uploads = useRef(new Map<DocumentType, AbortController>());

  const setSlot = (type: DocumentType, slot: DocumentSlot | undefined) =>
    setSlots((prev) => {
      const next = { ...prev };
      if (slot) next[type] = slot;
      else delete next[type];
      return next;
    });

  // Pick up anything already uploaded, e.g. coming back to this step.
  useEffect(() => {
    let cancelled = false;
    listDocuments().then(
      (docs) => {
        if (cancelled) return;
        setSlots((prev) => {
          const next = { ...prev };
          for (const doc of docs) if (!next[doc.type]) next[doc.type] = uploadedSlot(doc);
          return next;
        });
      },
      () => {
        // Nothing to show is a fine answer; an upload will report a real problem.
      },
    );
    const inFlight = uploads.current;
    return () => {
      cancelled = true;
      inFlight.forEach((controller) => controller.abort());
    };
  }, []);

  async function pick(type: DocumentType) {
    const result = await DocumentPicker.getDocumentAsync({ type: ['image/*', 'application/pdf'], copyToCacheDirectory: true });
    const asset = result.canceled ? undefined : result.assets[0];
    if (!asset) return;

    let picked: PickedDocument | string;
    try {
      picked = await readPicked(asset);
    } catch {
      picked = `Couldn't read ${asset.name}. Try choosing it again.`;
    }
    if (typeof picked === 'string') {
      setSlot(type, { status: 'error', message: picked });
      return;
    }

    const controller = new AbortController();
    uploads.current.set(type, controller);
    const base = { filename: picked.name, mimeType: picked.mimeType, sizeBytes: picked.sizeBytes };
    setSlot(type, { status: 'uploading', progress: 0, ...base });
    try {
      const doc = await uploadDocument(type, picked, (progress) => setSlot(type, { status: 'uploading', progress, ...base }), controller.signal);
      setSlot(type, uploadedSlot(doc));
    } catch (err) {
      if (controller.signal.aborted) return;
      setSlot(type, {
        status: 'error',
        message: err instanceof ApiError ? err.message : "The upload didn't go through. Check your connection and try again.",
      });
    } finally {
      uploads.current.delete(type);
    }
  }

  async function remove(type: DocumentType) {
    const slot = slots[type];
    if (slot?.status === 'uploading') {
      uploads.current.get(type)?.abort();
      setSlot(type, undefined);
      return;
    }
    if (slot?.status === 'done') {
      setSlot(type, { ...slot, removing: true });
      try {
        await deleteDocument(type);
        setSlot(type, undefined);
      } catch (err) {
        setSlot(type, { status: 'error', message: err instanceof ApiError ? err.message : "Couldn't remove that file. Try again." });
      }
      return;
    }
    setSlot(type, undefined);
  }

  const registration = slots[regSpec.key];
  const bir = slots.BIR;
  const permit = slots.MAYORS_PERMIT;
  const uploading = Object.values(slots).some((s) => s?.status === 'uploading');

  const missing: string[] = [];
  if (registration?.status !== 'done') missing.push(`your ${regSpec.key} certificate`);
  if (bir?.status !== 'done') missing.push('your BIR registration');
  const ready = missing.length === 0 && !uploading;

  const handleSubmit = () => {
    if (!ready) {
      setAttempted(true);
      return;
    }
    if (registration?.status !== 'done' || bir?.status !== 'done') return;
    onSubmit({
      registrationDoc: registration.document,
      birDoc: bir.document,
      mayorsPermit: permit?.status === 'done' ? permit.document : null,
    });
  };

  reportContinue(handleSubmit);

  return (
    <View style={styles.stepContent}>
      <ScreenTitle title="Your credentials" />
      {attempted && missing.length > 0 && <SummaryBanner message={`Add ${listOut(missing)} to submit.`} />}
      {attempted && missing.length === 0 && uploading && <SummaryBanner message="Wait for your files to finish uploading, then submit." />}
      <FormSection heading="Documents">
        <View style={{ gap: space.lg }}>
          <DocumentUploadRow
            name={regSpec.name}
            help={regSpec.help}
            required
            slot={registration}
            onPick={() => pick(regSpec.key)}
            onRemove={() => remove(regSpec.key)}
          />
          <FormDivider />
          <DocumentUploadRow
            name="BIR Form 2303 (certificate of registration)"
            help="Required for every business type. We read your TIN from it — no need to type it anywhere."
            required
            slot={bir}
            onPick={() => pick('BIR')}
            onRemove={() => remove('BIR')}
          />
          <FormDivider />
          <DocumentUploadRow
            name="Mayor's permit"
            help="Not needed to get verified. Businesses that add it later can reach Tier 3 sooner."
            required={false}
            slot={permit}
            onPick={() => pick('MAYORS_PERMIT')}
            onRemove={() => remove('MAYORS_PERMIT')}
          />
        </View>
      </FormSection>

      <Text style={styles.quietNote}>
        {ACCEPTED_DOCUMENT_HINT}. Your documents are seen by the Trustlink team who check them, and by nobody else. They are never shown on your profile — only the fact that you were verified, and the date.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stepContent: { gap: space.lg },
  quietNote: { marginTop: space.xs, fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.inkFaint },
});
