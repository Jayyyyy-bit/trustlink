// features/admin/DocumentViewer.tsx
// Shows one uploaded document to the admin reviewing it. The file is fetched with the admin's
// token when this mounts (the API only serves it while the business is pending), turned into a
// temporary in-memory URL, and that URL is released as soon as the viewer closes or switches
// file. Nothing is saved or cached. Web only: React Native has no blob URLs to render a PDF
// with, so on a phone this says where to review instead.
import { createElement, useEffect, useState } from 'react';
import { Platform, View, Text, StyleSheet } from 'react-native';
import { FileWarning } from 'lucide-react-native';
import { color, font, fontSize, iconSize, lineHeight, radius, space } from '../../components/ui/tokens';
import { fetchReviewDocument, type ReviewDocument } from '../../lib/api/admin';
import { ApiError } from '../../lib/api/client';

export default function DocumentViewer({ businessId, document }: { businessId: string; document: ReviewDocument }) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [unrenderable, setUnrenderable] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let objectUrl: string | null = null;
    let stale = false;
    setUrl(null);
    setError(null);
    setUnrenderable(false);
    fetchReviewDocument(businessId, document.type).then(
      (blob) => {
        if (stale) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      },
      (err) => {
        if (!stale) setError(err instanceof ApiError ? err.message : 'Could not load this document.');
      },
    );
    return () => {
      stale = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [businessId, document.type]);

  if (Platform.OS !== 'web') {
    return <Notice text="Documents can be reviewed on the web version only. Open the admin screen in a browser." />;
  }
  if (error) return <Notice text={error} tone="error" />;
  if (!url) return <Notice text="Loading document…" />;

  const isPdf = document.mimeType === 'application/pdf';
  if (unrenderable) {
    return (
      <Notice
        text={`This browser can't show ${document.filename} (${document.mimeType}). Open it in a new tab to view it.`}
        link={{ href: url, label: 'Open file' }}
      />
    );
  }

  return (
    <View style={styles.frame}>
      {isPdf
        ? createElement('iframe', { src: url, title: document.filename, style: { width: '100%', height: '100%', border: 0 } })
        : createElement('img', {
            src: url,
            alt: document.filename,
            onError: () => setUnrenderable(true),
            style: { width: '100%', height: '100%', objectFit: 'contain' },
          })}
    </View>
  );
}

function Notice({ text, tone, link }: { text: string; tone?: 'error'; link?: { href: string; label: string } }) {
  return (
    <View style={[styles.frame, styles.notice]}>
      {tone === 'error' && <FileWarning size={iconSize.lg} color={color.danger} strokeWidth={1.75} />}
      <Text style={[styles.noticeText, tone === 'error' ? { color: color.danger } : null]} accessibilityRole={tone === 'error' ? 'alert' : undefined}>{text}</Text>
      {link && createElement('a', { href: link.href, target: '_blank', rel: 'noreferrer', style: { fontFamily: font.bodyMedium, fontSize: fontSize.sm, color: color.primary } }, link.label)}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { height: 560, borderWidth: 1, borderColor: color.border, borderRadius: radius.lg, backgroundColor: color.surfaceSunken, overflow: 'hidden' },
  notice: { alignItems: 'center', justifyContent: 'center', gap: space.sm, padding: space.xl },
  noticeText: { maxWidth: 360, fontFamily: font.body, fontSize: fontSize.base, lineHeight: lineHeight.base, color: color.inkMuted, textAlign: 'center' },
});
