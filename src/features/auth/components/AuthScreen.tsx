import { OfflineNotice, PendingWriteNotice } from '../../../shared/components/RequestState';
import { fonts } from '../../../shared/tokens/typography';
import type { ImagePickerAsset } from 'expo-image-picker';
import { type Href, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { Text } from '../../../shared/components/Typography';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useThemeColors } from '../../../shared/hooks/useTheme';
import * as authApi from '../api/authApi';
import { ApiError } from '../api/authApi';
import { authFeedback } from '../lib/serverFeedback';
import { showGlobalNotice } from '../../../shared/stores/global-error-toast.store';
import { useAuth } from '../auth/AuthProvider';
import { APP_NAME } from '../config';
import { navigateAfterLogin } from '../lib/returnTo';
import {
  EMPTY_VALUES,
  LIMITS,
  fieldsFor,
  passwordStrength,
  validateAll,
  type FieldErrors,
  type FieldName,
  type FormValues,
  type Mode,
} from '../lib/validation';
import { Field, type InputHandle } from './auth/Field';
import { NoticeCard } from './auth/NoticeCard';
import { ProfilePreview } from './auth/ProfilePreview';
import { SegmentedControl } from './auth/SegmentedControl';


const COPY = {
  signin: {
    title: 'Welcome back',
    body: 'Sign in to pick up your feed where you left it.',
    cta: 'Sign in',
    busy: 'Signing in…',
    panel: 'Your feed is right where you left it.',
    switchPrompt: 'New here?',
    switchAction: 'Create an account',
  },
  signup: {
    title: 'Create your profile',
    body: 'Choose a handle. You can add a profile photo later.',
    cta: 'Create account',
    busy: 'Creating account…',
    panel: 'This is how you’ll show up in the feed.',
    switchPrompt: 'Already have an account?',
    switchAction: 'Sign in',
  },
} as const;

type Banner = { tone: 'error' | 'success'; text: string };

/* Breakpoints (px). Below SPLIT the form is a single column; from SPLIT up
   it sits beside a brand panel with a live profile preview. */
const SPLIT = 900;
const NARROW = 380;

export default function AuthScreen({
  initialMode = 'signin',
  returnTo,
}: {
  initialMode?: Mode;
  returnTo?: string;
}) {
  const router = useRouter();
  const { signIn } = useAuth();
  const { colors: authColors, isDark } = useThemeColors('auth');
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const isSplit = width >= SPLIT;
  const stackNames = width < NARROW;

  const [mode, setMode] = useState<Mode>(initialMode);
  const [values, setValues] = useState<FormValues>(EMPTY_VALUES);
  const [avatar, setAvatar] = useState<ImagePickerAsset | null>(null);
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});
  const [attempted, setAttempted] = useState(false);
  const [serverErrors, setServerErrors] = useState<FieldErrors>({});
  const [banner, setBanner] = useState<Banner | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const inputs = useRef<Partial<Record<FieldName, InputHandle | null>>>({});
  const pendingFocus = useRef<FieldName | null>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const fieldPositions = useRef<Partial<Record<FieldName, number>>>({});

  const scrollToField = (name: FieldName) => {
    const y = fieldPositions.current[name];
    if (y === undefined) return;
    setTimeout(() => {
      scrollRef.current?.scrollTo({ y: Math.max(0, y - 40), animated: true });
    }, 120);
  };

  const copy = COPY[mode];
  useEffect(() => {
    if (submitting || !pendingFocus.current) return;
    const field = pendingFocus.current; pendingFocus.current = null;
    inputs.current[field]?.focus(); scrollToField(field);
  }, [serverErrors, submitting]);
  const isSignup = mode === 'signup';
  const errors = useMemo(() => validateAll(values, mode), [values, mode]);
  const strength = useMemo(() => passwordStrength(values.password), [values.password]);

  const fullName = `${values.firstName} ${values.lastName}`.trim();
  const initials = (
    (values.firstName.trim()[0] ?? '') + (values.lastName.trim()[0] ?? '') ||
    values.username[0] ||
    ''
  ).toUpperCase();

  /** Server errors win; client errors only show once a field was touched or submit was tried. */
  const shown = (name: FieldName) =>
    serverErrors[name] ?? (touched[name] || attempted ? errors[name] : undefined);

  const setField = (name: FieldName, raw: string) => {
    const value = name === 'username' || name === 'email' ? raw.replace(/\s/g, '') : raw;
    setValues((v) => ({ ...v, [name]: value }));
    if (serverErrors[name]) setServerErrors((e) => ({ ...e, [name]: undefined }));
    if (banner?.tone === 'error') setBanner(null);
  };

  const bind = (name: FieldName) => ({
    editable: !submitting,
    ref: (el: InputHandle | null) => {
      inputs.current[name] = el;
    },
    value: values[name],
    onChangeText: (t: string) => setField(name, t),
    onFocus: () => scrollToField(name),
    onBlur: () => setTouched((t) => ({ ...t, [name]: true })),
    error: shown(name),
  });

  const focusNext = (name: FieldName) => {
    const order = fieldsFor(mode);
    inputs.current[order[order.indexOf(name) + 1]]?.focus();
  };

  const switchMode = (next: Mode) => {
    if (next === mode || submitting) return;
    setMode(next);
    setTouched({});
    setAttempted(false);
    setServerErrors({});
    setBanner(null);
    setShowPassword(false);
  };

  const handleError = (err: unknown) => {
    const api = err instanceof ApiError ? err : null;
    if (!api) {
      setBanner({ tone: 'error', text: 'Something went wrong. Try again.' });
      return;
    }
    const feedback = authFeedback(api, mode);
    setServerErrors(feedback.errors);
    const first = fieldsFor(mode).find((field) => feedback.errors[field]);
    pendingFocus.current = first ?? null;
    setBanner(feedback.message ? { tone: 'error', text: feedback.message } : null);
  };

  const onSubmit = async () => {
    if (submitting) return;
    Keyboard.dismiss();
    setBanner(null);
    setAttempted(true);

    const found = validateAll(values, mode);
    const firstInvalid = fieldsFor(mode).find((f) => found[f]);
    if (firstInvalid) {
      inputs.current[firstInvalid]?.focus();
      return;
    }

    setSubmitting(true);
    let accountCreated = false;
    try {
      if (isSignup) {
        await authApi.signup(values, avatar); // POST /auth/signup (multipart)
        accountCreated = true;
      }
      // The signup response carries no token, so sign in right away with the same credentials.
      const tokens = await authApi.signin({
        identifier: values.username.trim(),
        password: values.password,
      });
      await signIn(tokens);
      showGlobalNotice(isSignup ? 'Account created. Welcome to your feed.' : 'Signed in. Welcome back.');
      navigateAfterLogin(router, returnTo);
    } catch (err) {
      if (accountCreated) {
        // Account exists; only the automatic sign-in failed. Hand over to the sign-in form.
        setMode('signin');
        setValues({ ...EMPTY_VALUES, username: values.username });
        setAvatar(null);
        setTouched({});
        setAttempted(false);
        setBanner({ tone: 'success', text: 'Account created. Sign in to continue.' });
      } else {
        handleError(err);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const passwordToggle = (
    <Pressable
      onPress={() => setShowPassword((prev) => !prev)}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      accessibilityRole="button"
      accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
      className="min-h-11 min-w-11 rounded-lg bg-transparent px-2 py-1 active:opacity-70 dark:bg-page-dark"
    >
      <Text className="text-[13px] font-semibold text-slate-700 dark:text-white">
        {showPassword ? 'Hide' : 'Show'}
      </Text>
    </Pressable>
  );

  return (
    <View className="flex-1 flex-row bg-mint dark:bg-night"
      style={{ backgroundColor: authColors.background }}>
      {isSplit && (
        <View
          style={{
            width: Math.min(680, Math.round(width * 0.46)),
            paddingTop: insets.top + 48,
            paddingBottom: insets.bottom + 48,
          }}
          className="justify-center bg-surface px-12 dark:bg-surface-dark"
        >
          <Wordmark size={96} />
        </View>
      )}

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 16}
        className="flex-1"
      >
        <ScrollView
          ref={scrollRef}
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'web' ? 'none' : 'on-drag'}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            flexGrow: 1,
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: isSplit ? 48 : 20,
            paddingTop: insets.top + 24,
            paddingBottom: insets.bottom + 48,
          }}
        >
          <View className="w-full max-w-[460px] gap-6">
            {!isSplit && <Wordmark size={Math.min(80, Math.max(56, Math.round(width * 0.17)))} />}

            <OfflineNotice message="You're offline. You can fill in the form; reconnect before submitting. Nothing is queued." />
            <View className="gap-2">
              <Text
                accessibilityRole="header"
                className="font-display text-[30px] leading-[34px] tracking-normal text-ink dark:text-mist"
              >
                {copy.title}
              </Text>
              <Text className="text-[16px] leading-6 text-ink/70 dark:text-mist/70">
                {copy.body}
              </Text>
            </View>

            <SegmentedControl
              value={mode}
              onChange={switchMode}
              options={[
                { value: 'signin', label: 'Sign in' },
                { value: 'signup', label: 'Create account' },
              ]}
            />

            {banner && (
              <NoticeCard
                title={
                  banner.tone === 'error'
                    ? isSignup ? 'Could not create account' : 'Sign-in failed'
                    : 'Account created'
                }
                tone={banner.tone === 'error' ? 'error' : 'neutral'}
              >
                {banner.text}
              </NoticeCard>
            )}

            <View className="gap-4">
              {isSignup && (
                <>
                  <View className={stackNames ? 'gap-4' : 'flex-row gap-3'}>
                    <View className={stackNames ? '' : 'flex-1'}>
                      <Field
                        label="First name"
                        autoComplete="given-name"
                        textContentType="givenName"
                        autoCapitalize="words"
                        returnKeyType="next"
                        onSubmitEditing={() => focusNext('firstName')}
                        {...bind('firstName')}
                      />
                    </View>
                    <View className={stackNames ? '' : 'flex-1'}>
                      <Field
                        label="Last name"
                        autoComplete="family-name"
                        textContentType="familyName"
                        autoCapitalize="words"
                        returnKeyType="next"
                        onSubmitEditing={() => focusNext('lastName')}
                        {...bind('lastName')}
                      />
                    </View>
                  </View>
                </>
              )}

              <Field
                label={isSignup ? 'Username' : 'Username or email'}
                hint={
                  isSignup
                    ? `Letters and numbers. ${LIMITS.username.min}–${LIMITS.username.max} characters.`
                    : undefined
                }
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete={isSignup ? 'username-new' : 'username'}
                textContentType="username"
                returnKeyType="next"
                onSubmitEditing={() => focusNext('username')}
                {...bind('username')}
              />

              {isSignup && (
                <View
                  onLayout={(e) => {
                    fieldPositions.current.email = e.nativeEvent.layout.y;
                  }}
                >
                  <Field
                    label="Email"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="email"
                    textContentType="emailAddress"
                    returnKeyType="next"
                    onSubmitEditing={() => focusNext('email')}
                    {...bind('email')}
                  />
                </View>
              )}

              <View
                className="gap-3"
                onLayout={(e) => {
                  fieldPositions.current.password = e.nativeEvent.layout.y;
                }}
              >
                <Field
                  label="Password"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete={isSignup ? 'new-password' : 'password'}
                  textContentType={isSignup ? 'newPassword' : 'password'}
                  returnKeyType={isSignup ? 'next' : 'go'}
                  onSubmitEditing={isSignup ? () => focusNext('password') : onSubmit}
                  right={passwordToggle}
                  {...bind('password')}
                />
                {isSignup && values.password.length > 0 && <StrengthMeter {...strength} dark={isDark} />}
              </View>

              {isSignup && (
                <View
                  onLayout={(e) => {
                    fieldPositions.current.bio = e.nativeEvent.layout.y;
                  }}
                >
                  <Field
                    label="Bio (optional)"
                    multiline
                    maxLength={LIMITS.bio}
                    autoCapitalize="sentences"
                    counter={`${values.bio.length}/${LIMITS.bio}`}
                    {...bind('bio')}
                  />
                </View>
              )}
            </View>

            <Pressable
              onPress={onSubmit}
              disabled={submitting}
              accessibilityRole="button"
              accessibilityLabel={submitting ? copy.busy : copy.cta}
              accessibilityState={{ disabled: submitting, busy: submitting }}
              style={{
                backgroundColor: isDark ? '#FFFFFF' : '#000000',
              }}
              className="min-h-11 min-w-11 h-[52px] flex-row items-center justify-center gap-3 rounded-full active:opacity-85 disabled:opacity-50"
            >
              {submitting && (
                <ActivityIndicator color={isDark ? '#000000' : '#FFFFFF'} />
              )}
              <Text
                style={{
                  color: isDark ? '#000000' : '#FFFFFF',
                }}
                className="text-[16px] font-bold tracking-tight"
              >
                {submitting ? copy.busy : copy.cta}
              </Text>
            </Pressable>

            <PendingWriteNotice pending={submitting} />
            {!isSignup ? (
              <Pressable
                onPress={() => router.push('/forgot-password')}
                accessibilityRole="link"
                accessibilityLabel="Forgot password?"
                className="min-h-11 min-w-11 h-11 self-end justify-center px-2 active:opacity-70"
              >
                <Text style={{ color: authColors.text }} className="font-body-semibold text-[15px]">
                  Forgot password?
                </Text>
              </Pressable>
            ) : null}

            <View className="flex-row flex-wrap items-center justify-center gap-x-2">
              <Text style={{ color: authColors.textMuted }} className="text-[15px]">
                {copy.switchPrompt}
              </Text>
              <Pressable
                onPress={() => switchMode(isSignup ? 'signin' : 'signup')}
                accessibilityRole="button"
                className="min-h-11 min-w-11 py-2"
              >
                <Text style={{ color: authColors.text }} className="font-body-semibold text-[15px]">  
                  {copy.switchAction}
                </Text>
              </Pressable>
            </View>

            <View className="flex-row flex-wrap items-center justify-center gap-x-3 pt-1">
              <Pressable
                onPress={() => router.push('/settings/legal?doc=terms' as Href)}
                accessibilityRole="link"
                accessibilityLabel="Terms of Service"
                className="min-h-11 min-w-11 min-h-11 justify-center px-1 active:opacity-70"
              >
                <Text style={{ color: authColors.textMuted }} className="text-[12px] underline">
                  Terms
                </Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/settings/legal?doc=privacy' as Href)}
                accessibilityRole="link"
                accessibilityLabel="Privacy Policy"
                className="min-h-11 min-w-11 min-h-11 justify-center px-1 active:opacity-70"
              >
                <Text style={{ color: authColors.textMuted }} className="text-[12px] underline">
                  Privacy Policy
                </Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/settings/legal?doc=guidelines' as Href)}
                accessibilityRole="link"
                accessibilityLabel="Community Guidelines"
                className="min-h-11 min-w-11 min-h-11 justify-center px-1 active:opacity-70"
              >
                <Text style={{ color: authColors.textMuted }} className="text-[12px] underline">
                  Community Guidelines
                </Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

/* ---------- small local pieces ---------- */

function Wordmark({ size = 72 }: { size?: number }) {
  return <Text accessibilityRole="header" style={{ fontFamily: fonts.serifBold, fontSize: Math.min(size, 48), lineHeight: 64 }} className="text-primary dark:text-primary-dark">{APP_NAME}</Text>;
}

function StrengthMeter({ score, label, dark }: { score: number; label: string; dark: boolean }) {
  const active = score <= 1 ? (dark ? '#F87171' : '#B91C1C') : dark ? '#F5F5F5' : '#1A1A1A';
  const idle = dark ? '#2A2A2A' : '#E5E5E5';
  return (
    <View
      accessible
      accessibilityLabel={`Password strength: ${label}`}
      className="flex-row items-center gap-3"
    >
      <View className="flex-1 flex-row gap-2">
        {[1, 2, 3, 4].map((i) => (
          <View
            key={i}
            style={{ backgroundColor: i <= score ? active : idle }}
            className="h-1.5 flex-1 rounded-full"
          />
        ))}
      </View>
      <Text className="w-16 text-right text-[13px] text-ink/70 dark:text-mist/70">{label}</Text>
    </View>
  );
}
