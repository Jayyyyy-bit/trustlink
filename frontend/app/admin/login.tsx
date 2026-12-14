// app/admin/login.tsx
// The admin area's own sign-in. Separate from the business login: it calls POST /auth/admin/login,
// which only accepts accounts with the admin role, and it lands on the review queue. It never
// links to or from the business app.
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { color, font, fontSize, layout, letterSpacing, lineHeight, radius, space } from '../../components/ui/tokens';
import { ApiError, apiFetch, storeTokens, type AuthTokens } from '../../lib/api/client';

export default function AdminLoginRoute() {
  const router = useRouter();
  const { session } = useLocalSearchParams<{ session?: string }>();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (busy) return;
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const tokens = await apiFetch<AuthTokens>('/auth/admin/login', {
        method: 'POST',
        body: { email: email.trim(), password },
        skipAuth: true,
      });
      await storeTokens(tokens);
      router.replace('/admin');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reach the server. Check your connection and try again.');
      setBusy(false);
    }
  }

  return (
    <View style={styles.root}>
      <View style={styles.card}>
        <Text style={styles.tag}>Trustlink admin</Text>
        <Text style={styles.title}>Sign in</Text>
        {session === 'ended' && <Text style={styles.notice}>Your session ended. Sign in again.</Text>}

        <View style={{ gap: space.xs }}>
          <Text style={styles.label}>Email</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            style={styles.input}
            accessibilityLabel="Email"
          />
        </View>
        <View style={{ gap: space.xs }}>
          <Text style={styles.label}>Password</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="current-password"
            onSubmitEditing={submit}
            style={styles.input}
            accessibilityLabel="Password"
          />
        </View>

        {error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}

        <Pressable onPress={submit} disabled={busy} accessibilityRole="button" style={({ pressed }) => [styles.button, pressed ? { backgroundColor: color.primaryPressed } : null, busy ? { opacity: 0.7 } : null]}>
          {busy ? <ActivityIndicator color={color.onPrimary} /> : <Text style={styles.buttonLabel}>Sign in</Text>}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.canvas, alignItems: 'center', justifyContent: 'center', padding: layout.screenPadding },
  card: { width: '100%', maxWidth: 400, borderWidth: 1, borderColor: color.border, borderRadius: radius.xl, backgroundColor: color.surface, padding: space.xxl, gap: space.lg },
  tag: { fontFamily: font.mono, fontSize: fontSize.micro, letterSpacing: letterSpacing.label, textTransform: 'uppercase', color: color.primary },
  title: { fontFamily: font.display, fontSize: fontSize.xl, color: color.ink },
  notice: { fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.inkMuted },
  label: { fontFamily: font.bodyMedium, fontSize: fontSize.sm, color: color.inkMuted },
  input: { borderWidth: 1, borderColor: color.border, borderRadius: radius.lg, backgroundColor: color.canvas, paddingHorizontal: space.md, paddingVertical: space.md, fontFamily: font.body, fontSize: fontSize.base, color: color.ink },
  error: { fontFamily: font.body, fontSize: fontSize.sm, color: color.danger },
  button: { minHeight: layout.minTouchTarget, borderRadius: radius.pill, backgroundColor: color.primary, alignItems: 'center', justifyContent: 'center' },
  buttonLabel: { fontFamily: font.bodySemi, fontSize: fontSize.base, color: color.onPrimary },
});
