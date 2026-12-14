// features/auth/AuthModal.tsx
// One component, two states from an AuthMode prop — LOGIN and SIGNUP share the same shell
// (overlay, card, entrance animation) and swap only the title, copy, and submit action.
// Toggling between them (the "Create one" / "Log in" link) is local state, seeded from
// `initialMode` whenever the modal opens — it never asks the caller to re-render with a new
// mode mid-session.
//
// Rebuilt from docs/design/Trustlink Landing.dc.html's login/signup card: same fade+scale
// entrance and per-field fade-up, condensed to the two fields the backend actually accepts
// (email + password) — the design's business-name/mobile signup fields and social/"help me
// sign up" buttons have no backing endpoint, so they're cut rather than left as dead ends.
//
// Login calls POST /auth/login, stores the returned tokens, and routes to /home — or to
// /onboarding if the account never finished it (no business yet). Signup
// calls POST /auth/signup, which creates a bare UNVERIFIED account and returns tokens the
// same way; they're stored before routing to /onboarding, whose submit is authenticated.

import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { Easing, useSharedValue, useAnimatedStyle, withDelay, withTiming } from 'react-native-reanimated';
import { Eye, EyeOff } from 'lucide-react-native';
import { color, font, fontSize, iconSize, lineHeight, letterSpacing, radius, space, layout } from '../../components/ui/tokens';
import { apiFetch, ApiError, storeTokens, type AuthTokens } from '../../lib/api/client';
import { getMe } from '../../lib/api/me';
import type { AuthMode } from '../../lib/types';

const CARD_MAX_WIDTH = 440;
// Same rules as POST /auth/signup, checked here first so the message can sit by the field.
const MIN_PASSWORD_LENGTH = 8;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ENTRANCE_EASING = Easing.bezier(0.32, 0.72, 0, 1);

interface AuthErrors {
  email?: string;
  password?: string;
  /** Not about one field: server down, or something we didn't expect. */
  form?: string;
  /** The email is taken, so offer to log in with it. */
  emailTaken?: boolean;
}

function checkFields(isLogin: boolean, email: string, password: string): AuthErrors | null {
  const errors: AuthErrors = {};
  if (!email) errors.email = 'Enter your email address.';
  else if (!EMAIL_RE.test(email)) errors.email = "That doesn't look like an email address. It should look like you@business.ph.";
  if (!password) errors.password = isLogin ? 'Enter your password.' : 'Choose a password.';
  // Signup only. At login a short password is simply a wrong one.
  else if (!isLogin && password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `That password is too short. Use at least ${MIN_PASSWORD_LENGTH} characters (yours has ${password.length}).`;
  }
  return errors.email || errors.password ? errors : null;
}

function describeFailure(err: unknown, isLogin: boolean): AuthErrors {
  if (!(err instanceof ApiError)) {
    return { form: "We couldn't reach Trustlink. Check your connection and try again." };
  }
  // Doesn't say which one is wrong: that would tell a stranger who has an account.
  if (isLogin && err.status === 401) return { password: "That email and password don't match. Check both and try again." };
  if (!isLogin && err.status === 409) return { email: 'This email already has an account.', emailTaken: true };
  if (err.status >= 500) return { form: 'Something went wrong on our side. Try again in a moment.' };
  return { form: err.message };
}

export interface AuthModalProps {
  visible: boolean;
  initialMode: AuthMode;
  /** The user was sent here because their session is gone — says so on the login card. */
  sessionEnded?: boolean;
  onClose: () => void;
}

export default function AuthModal({ visible, initialMode, sessionEnded = false, onClose }: AuthModalProps) {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<AuthErrors>({});
  const [showPassword, setShowPassword] = useState(false);
  const [showResetNote, setShowResetNote] = useState(false);

  const overlayOpacity = useSharedValue(0);
  const cardOpacity = useSharedValue(0);
  const cardScale = useSharedValue(0.94);
  const fieldsOpacity = useSharedValue(0);
  const fieldsY = useSharedValue(10);

  // Reset to a clean form and replay the entrance every time the modal opens.
  useEffect(() => {
    if (!visible) return;
    setMode(initialMode);
    setEmail('');
    setPassword('');
    setErrors({});
    setShowPassword(false);
    setShowResetNote(false);
    setLoading(false);

    overlayOpacity.value = withTiming(1, { duration: 260, easing: Easing.out(Easing.ease) });
    cardOpacity.value = withDelay(90, withTiming(1, { duration: 420, easing: Easing.out(Easing.ease) }));
    cardScale.value = withDelay(90, withTiming(1, { duration: 560, easing: ENTRANCE_EASING }));
    fieldsOpacity.value = withDelay(160, withTiming(1, { duration: 420, easing: Easing.out(Easing.ease) }));
    fieldsY.value = withDelay(160, withTiming(0, { duration: 420, easing: ENTRANCE_EASING }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, initialMode]);

  // Replay only the fields' fade-up when the mode toggles inside an already-open modal —
  // matches the design's per-block tl-fade-up on the sc-if swap between login/signup.
  useEffect(() => {
    if (!visible) return;
    fieldsOpacity.value = 0;
    fieldsY.value = 10;
    fieldsOpacity.value = withTiming(1, { duration: 380, easing: Easing.out(Easing.ease) });
    fieldsY.value = withTiming(0, { duration: 380, easing: ENTRANCE_EASING });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const overlayStyle = useAnimatedStyle(() => ({ opacity: overlayOpacity.value }));
  const cardStyle = useAnimatedStyle(() => ({ opacity: cardOpacity.value, transform: [{ scale: cardScale.value }] }));
  const fieldsStyle = useAnimatedStyle(() => ({ opacity: fieldsOpacity.value, transform: [{ translateY: fieldsY.value }] }));

  const isLogin = mode === 'LOGIN';
  const PasswordIcon = showPassword ? EyeOff : Eye;

  const handleSwitchMode = () => {
    if (loading) return;
    setMode(isLogin ? 'SIGNUP' : 'LOGIN');
    setErrors({});
    setShowPassword(false);
    setShowResetNote(false);
  };

  const handleSubmit = async () => {
    if (loading) return;

    const trimmedEmail = email.trim();
    const invalid = checkFields(isLogin, trimmedEmail, password);
    if (invalid) {
      setErrors(invalid);
      return;
    }

    setErrors({});
    setLoading(true);
    try {
      if (isLogin) {
        const data = await apiFetch<AuthTokens>('/auth/login', {
          method: 'POST',
          body: { email: trimmedEmail, password },
          skipAuth: true,
        });
        await storeTokens(data);
        const needsOnboarding = await getMe().then((me) => me.business === null, () => false);
        onClose();
        router.replace(needsOnboarding ? '/onboarding' : '/home');
      } else {
        const data = await apiFetch<AuthTokens>('/auth/signup', {
          method: 'POST',
          body: { email: trimmedEmail, password },
          skipAuth: true,
        });
        await storeTokens(data);
        onClose();
        router.replace('/onboarding');
      }
    } catch (err) {
      setErrors(describeFailure(err, isLogin));
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <Animated.View style={[styles.overlay, overlayStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} disabled={loading} />

        <Pressable style={styles.backButton} onPress={onClose} disabled={loading} hitSlop={space.sm}>
          <Text style={styles.backButtonLabel}>Back to site</Text>
        </Pressable>

        <ScrollView
          style={StyleSheet.absoluteFill}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          pointerEvents="box-none"
        >
          <Animated.View style={[styles.card, cardStyle]}>
            <View style={styles.headingBlock}>
              <Text style={styles.title}>{isLogin ? 'Welcome back.' : 'Get your credential.'}</Text>
              <Text style={styles.subtitle}>
                {isLogin
                  ? sessionEnded
                    ? "You're not logged in anymore. Log in again to continue."
                    : 'Log in to see your credential and who has been checking it.'
                  : 'Free to start. All we need is your email and a password.'}
              </Text>
            </View>

            <Animated.View style={fieldsStyle}>
              {errors.form && (
                <View style={styles.errorBanner}>
                  <View style={styles.errorDot} />
                  <Text style={styles.errorText}>{errors.form}</Text>
                </View>
              )}

              <View style={styles.fields}>
                <View style={styles.field}>
                  <Text style={styles.fieldLabel}>Email</Text>
                  <TextInput
                    value={email}
                    onChangeText={(v) => {
                      setEmail(v);
                      setErrors({});
                    }}
                    placeholder="you@business.ph"
                    placeholderTextColor={color.inkFaint}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    editable={!loading}
                    style={[styles.input, errors.email ? styles.inputError : null]}
                  />
                  {errors.email && (
                    <Text style={styles.fieldError} accessibilityRole="alert">
                      {errors.email}
                      {errors.emailTaken && (
                        <>
                          {' '}
                          <Text onPress={handleSwitchMode} style={styles.fieldErrorLink}>Log in instead</Text>
                        </>
                      )}
                    </Text>
                  )}
                </View>
                <View style={styles.field}>
                  <Text style={styles.fieldLabel}>Password</Text>
                  <View>
                    <TextInput
                      value={password}
                      onChangeText={(v) => {
                        setPassword(v);
                        setErrors({});
                      }}
                      placeholder="••••••••"
                      placeholderTextColor={color.inkFaint}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                      editable={!loading}
                      style={[styles.input, styles.passwordInput, errors.password ? styles.inputError : null]}
                    />
                    <Pressable
                      onPress={() => setShowPassword((v) => !v)}
                      accessibilityRole="button"
                      accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                      style={styles.passwordToggle}
                    >
                      <PasswordIcon size={iconSize.lg} color={color.inkMuted} strokeWidth={1.75} />
                    </Pressable>
                  </View>
                  {errors.password ? (
                    <Text style={styles.fieldError} accessibilityRole="alert">{errors.password}</Text>
                  ) : (
                    !isLogin && <Text style={styles.fieldHint}>At least {MIN_PASSWORD_LENGTH} characters.</Text>
                  )}
                  {isLogin && (
                    <Text
                      onPress={() => setShowResetNote((v) => !v)}
                      accessibilityRole="button"
                      style={styles.forgotLink}
                    >
                      Forgot password?
                    </Text>
                  )}
                  {isLogin && showResetNote && (
                    <View style={styles.resetNote}>
                      <Text style={styles.resetNoteText}>
                        Password reset isn&apos;t available yet. Contact Trustlink support and we&apos;ll help you get back into your account.
                      </Text>
                    </View>
                  )}
                </View>
              </View>

              <Pressable
                onPress={handleSubmit}
                disabled={loading}
                style={({ pressed }) => [styles.submit, pressed && !loading && styles.submitPressed, loading && styles.submitDisabled]}
              >
                {loading ? (
                  <ActivityIndicator color={color.canvas} />
                ) : (
                  <Text style={styles.submitLabel}>{isLogin ? 'Log in' : 'Create my account'}</Text>
                )}
              </Pressable>

              <View style={styles.switchRow}>
                <Text style={styles.switchText}>
                  {isLogin ? "Don't have an account? " : 'Already have an account? '}
                  <Text onPress={handleSwitchMode} style={styles.switchLink}>
                    {isLogin ? 'Create one' : 'Log in'}
                  </Text>
                </Text>
              </View>
            </Animated.View>
          </Animated.View>
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'transparent' },

  backButton: {
    position: 'absolute',
    top: space.xxl,
    right: layout.screenPadding,
    zIndex: 3,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: radius.pill,
    paddingVertical: space.sm,
    paddingHorizontal: space.lg,
  },
  backButtonLabel: { fontFamily: font.body, fontSize: fontSize.sm, color: color.ink },

  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 96,
    paddingHorizontal: layout.screenPadding,
    paddingBottom: space.section,
  },

  card: {
    width: '100%',
    maxWidth: CARD_MAX_WIDTH,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: radius.xl,
    padding: space.xxxl,
    gap: space.xxl,
  },

  headingBlock: { gap: space.sm },
  title: { fontFamily: font.display, fontSize: fontSize.display, lineHeight: lineHeight.display, letterSpacing: letterSpacing.tight, color: color.ink },
  subtitle: { fontFamily: font.body, fontSize: fontSize.base, lineHeight: lineHeight.base, color: color.inkMuted },

  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.sm,
    borderWidth: 1,
    borderColor: color.dangerBorder,
    backgroundColor: color.dangerFaint,
    borderRadius: radius.lg,
    padding: space.md,
    marginBottom: space.lg,
  },
  errorDot: { width: 7, height: 7, borderRadius: radius.pill, backgroundColor: color.danger, marginTop: 5 },
  errorText: { flex: 1, fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.ink },

  fields: { gap: space.lg, marginBottom: space.xl },
  field: { gap: space.sm },
  fieldLabel: {
    fontFamily: font.mono,
    fontSize: fontSize.micro,
    letterSpacing: letterSpacing.label,
    textTransform: 'uppercase',
    color: color.inkFaint,
  },
  input: {
    width: '100%',
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: radius.lg,
    paddingVertical: space.lg,
    paddingHorizontal: space.lg,
    fontFamily: font.body,
    fontSize: fontSize.base,
    color: color.ink,
    backgroundColor: color.surface,
  },
  inputError: { borderColor: color.danger },
  passwordInput: { paddingRight: layout.minTouchTarget + space.sm },
  passwordToggle: { position: 'absolute', right: space.xs, top: 0, bottom: 0, width: layout.minTouchTarget, alignItems: 'center', justifyContent: 'center' },
  fieldError: { fontFamily: font.bodyMedium, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.danger },
  fieldErrorLink: { textDecorationLine: 'underline' },
  fieldHint: { fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.inkMuted },
  forgotLink: { alignSelf: 'flex-start', fontFamily: font.bodyMedium, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.primary },
  resetNote: { borderRadius: radius.lg, backgroundColor: color.surfaceSunken, padding: space.md },
  resetNoteText: { fontFamily: font.body, fontSize: fontSize.sm, lineHeight: lineHeight.sm, color: color.ink },

  submit: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: layout.minTouchTarget,
    backgroundColor: color.ink,
    borderRadius: radius.pill,
    paddingVertical: space.lg,
    paddingHorizontal: space.xxl,
  },
  submitPressed: { opacity: 0.85 },
  submitDisabled: { opacity: 0.7 },
  submitLabel: { fontFamily: font.bodyMedium, fontSize: fontSize.base, color: color.canvas },

  switchRow: { alignItems: 'center', marginTop: space.xl },
  switchText: { fontFamily: font.body, fontSize: fontSize.sm, color: color.inkMuted, textAlign: 'center' },
  switchLink: { fontFamily: font.bodyMedium, color: color.ink },
});
