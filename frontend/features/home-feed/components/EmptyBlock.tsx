// features/home-feed/components/EmptyBlock.tsx
// What a section shows when it has nothing: a title saying so, a line saying why or what to do,
// and, where there is a sensible next step, one action. Used instead of a heading over blank space.

import { StyleSheet, Text, View } from 'react-native';
import { color, font, fontSize, lineHeight, radius, space } from '../../../components/ui/tokens';
import { FeedButton } from './FeedButton';

export function EmptyBlock({
  title,
  body,
  actionLabel,
  onAction,
}: {
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.empty}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.body}>{body}</Text>
      {actionLabel && onAction && <FeedButton label={actionLabel} variant="outline" onPress={onAction} />}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { borderWidth: 1, borderColor: color.border, borderStyle: 'dashed', borderRadius: radius.xl, padding: space.xl, gap: space.sm, alignItems: 'flex-start' },
  title: { fontFamily: font.display, fontSize: fontSize.base, color: color.ink },
  body: { fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.inkMuted, marginBottom: space.xs },
});
