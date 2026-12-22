import { pickAvatar, type AvatarIssue } from '../lib/pickAvatar';
import { formFeedback } from '../../../shared/lib/formFeedback';
import { OfflineNotice, PendingWriteNotice, RequestState } from '../../../shared/components/RequestState';
import { useDiscardChanges } from '../../../shared/hooks/useDiscardChanges';
import { useSessionTextDraft } from '../../../shared/hooks/useSessionTextDraft';
import { EditProfileSkeleton } from '../components/ProfileSkeleton';
import type * as ImagePicker from 'expo-image-picker';
import { useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, View } from 'react-native';
import { Text } from '../../../shared/components/Typography';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../../../shared/hooks/useTheme';
import { Field, type InputHandle } from '../../auth';
import { MonogramAvatar } from '../../../shared/components/MonogramAvatar';
import { useUpdateProfile } from '../hooks/useUpdateProfile';
import { useCurrentUserProfile } from '../hooks/useUserProfile';
import { BIO_MAX_LENGTH, NAME_MAX_LENGTH } from '../types/profile.types';

type EditProfileScreenProps = {
  /** Called on cancel and after a successful save. */
  onDone: () => void;
};

export function EditProfileScreen({ onDone }: EditProfileScreenProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme('app');
  const query = useCurrentUserProfile();
  const { profile, isLoading, error, refetch } = query;
  const update = useUpdateProfile();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [bio, setBio] = useState('');
  const [avatar, setAvatar] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [ready, setReady] = useState(false);
  const [avatarIssue, setAvatarIssue] = useState<AvatarIssue>();
  const [picking, setPicking] = useState(false);
  const [serverErrors, setServerErrors] = useState<Partial<Record<'firstName' | 'lastName' | 'bio' | 'avatar', string>>>({});
  const [formError, setFormError] = useState<string>();
  const [touched, setTouched] = useState<Partial<Record<'firstName' | 'lastName' | 'bio', boolean>>>({});
  const inputs = useRef<Partial<Record<'firstName' | 'lastName' | 'bio', InputHandle | null>>>({});
  const pendingFocus = useRef<'firstName' | 'lastName' | 'bio' | null>(null);
  useEffect(() => {
    if (update.isPending || !pendingFocus.current) return;
    const field = pendingFocus.current; pendingFocus.current = null; inputs.current[field]?.focus();
  }, [serverErrors, update.isPending]);
  const active = useRef(true);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  const clearError = (field: 'firstName' | 'lastName' | 'bio' | 'avatar') => { setServerErrors((errors) => ({ ...errors, [field]: undefined })); setFormError(undefined); };

  // Seed the form once, when the profile first arrives (not on every background refetch).
  useEffect(() => {
    if (profile && !ready) {
      setFirstName(profile.firstName);
      setLastName(profile.lastName);
      setBio(profile.bio);
      setReady(true);
    }
  }, [profile, ready]);

  const errors = useMemo(
    () => ({
      firstName: !firstName.trim() ? 'First name is required.' : firstName.trim().length > NAME_MAX_LENGTH ? `Use ${NAME_MAX_LENGTH} characters or fewer.` : undefined,
      lastName: lastName.trim().length > NAME_MAX_LENGTH ? `Use ${NAME_MAX_LENGTH} characters or fewer.` : undefined,
      bio: bio.length > BIO_MAX_LENGTH ? `Bio must be ${BIO_MAX_LENGTH} characters or fewer.` : undefined,
    }),
    [firstName, lastName, bio],
  );

  const dirty =
    !!profile &&
    (firstName.trim() !== profile.firstName ||
      lastName.trim() !== profile.lastName ||
      bio.trim() !== profile.bio ||
      avatar !== null);

  const draft = useSessionTextDraft(profile?._id, 'profile-edit', ready, dirty, { firstName, lastName, bio },
    (fields) => { setFirstName(fields.firstName); setLastName(fields.lastName); setBio(fields.bio); });
  const discard = useDiscardChanges(ready && dirty, update.isPending, draft.clear);

  const chooseAvatar = async () => {
    if (picking || update.isPending) return;
    setPicking(true); setAvatarIssue(undefined); clearError('avatar');
    const choice = await pickAvatar();
    if (!active.current) return;
    setPicking(false);
    if (choice.kind === 'selected') setAvatar(choice.asset);
    else if (choice.kind !== 'cancelled') setAvatarIssue(choice);
  };
  const openPhotoSettings = async () => {
    try { await Linking.openSettings(); }
    catch { if (active.current) setAvatarIssue({ kind: 'denied', message: 'Could not open Settings. Open device Settings manually to check photo access, or continue with your current avatar.' }); }
  };

  const save = () => {
    setAttempted(true);
    const first = (['firstName', 'lastName', 'bio'] as const).find((field) => errors[field]);
    if (first) { inputs.current[first]?.focus(); return; }
    if (!profile || update.isPending || picking) return;
    setServerErrors({}); setFormError(undefined);
    update.mutate({ username: profile.username, firstName, lastName, bio, avatar },
      { onSuccess: () => { draft.clear(); discard.finish(onDone); }, onError: (error) => {
        const feedback = formFeedback(error, ['firstName', 'lastName', 'bio', 'avatar'] as const);
        setServerErrors(feedback.errors); setFormError(feedback.message);
        const first = (['firstName', 'lastName', 'bio'] as const).find((field) => feedback.errors[field]);
        pendingFocus.current = first ?? null;
      } });
  };

  const loading = isLoading || Boolean(profile && !ready);
  const canSave = dirty && !update.isPending && !picking && !loading;
  const topBar = (
    <View
      style={{ paddingTop: insets.top }}
      className="border-b border-hairline bg-page dark:border-hairline-dark dark:bg-page-dark"
    >
      <View className="h-14 w-full max-w-[640px] flex-row items-center justify-between self-center px-4">
        <Pressable onPress={() => discard.cancel(onDone)} hitSlop={8} accessibilityRole="button" className="min-h-11 min-w-11 active:opacity-60">
          <Text className="text-[16px] text-primary dark:text-primary-dark">Cancel</Text>
        </Pressable>
        <Text
          accessibilityRole="header"
          className="text-[17px] font-bold text-primary dark:text-primary-dark"
        >
          Edit profile
        </Text>
        <Pressable
          onPress={save}
          disabled={!canSave}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSave, busy: update.isPending }}
          className="min-h-11 min-w-11 active:opacity-60"
        >
          <Text
            style={{ opacity: canSave ? 1 : 0.4 }}
            className="text-[16px] font-bold text-primary dark:text-primary-dark"
          >
            {update.isPending ? 'Saving…' : 'Save'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
  if (loading || !profile) return <View className="flex-1 bg-page dark:bg-page-dark">
    {topBar}
    <RequestState pending={loading} fetching={query.isFetching} error={error} queryKey={query.queryKey} onRetry={refetch}>
      <EditProfileSkeleton />
    </RequestState>
  </View>;

  return (
    <View className="flex-1 bg-page dark:bg-page-dark">
      {topBar}
      {discard.dialog}
      <OfflineNotice message="You're offline. Keep editing here; reconnect to save or post changes. Nothing is queued." />

      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'web' ? 'none' : 'on-drag'}
          contentContainerStyle={{ alignItems: 'center', paddingBottom: insets.bottom + 32 }}
        >
          <View className="w-full max-w-[640px] gap-6 px-6 pt-6">
            <Pressable
              onPress={() => void chooseAvatar()}
              disabled={picking || update.isPending}
              accessibilityState={{ disabled: picking || update.isPending, busy: picking }}
              accessibilityRole="button"
              accessibilityLabel="Change profile photo"
              className="min-h-11 min-w-11 items-center gap-2 active:opacity-70"
            >
              <MonogramAvatar
                username={profile.username}
                displayName={`${firstName} ${lastName}`}
                avatarUrl={avatar?.uri ?? profile.avatarUrl}
                size={96}
              />
              <Text style={{ color: colors.text }} className="text-[14px] font-bold">
                {picking ? 'Opening photos…' : 'Change photo'}
              </Text>
            </Pressable>

            {(avatarIssue || serverErrors.avatar) && <View className="gap-2">
              <Text accessibilityRole="alert" style={{ color: colors.danger }}>{serverErrors.avatar ?? avatarIssue?.message}</Text>
              <View className="flex-row flex-wrap gap-4">
                <Pressable accessibilityRole="button" onPress={() => void chooseAvatar()} disabled={picking || update.isPending} className="min-h-11 min-w-11 justify-center py-2"><Text className="text-label font-semibold text-primary dark:text-primary-dark">Try photo picker again</Text></Pressable>
                {avatarIssue?.kind === 'denied' && Platform.OS !== 'web' && <Pressable accessibilityRole="button" onPress={() => void openPhotoSettings()} className="min-h-11 min-w-11 justify-center py-2"><Text className="text-label font-semibold text-primary dark:text-primary-dark">Open Settings</Text></Pressable>}
                <Pressable accessibilityRole="button" disabled={update.isPending} onPress={() => { setAvatar(null); setAvatarIssue(undefined); clearError('avatar'); }} className="min-h-11 min-w-11 justify-center py-2"><Text className="text-label font-semibold text-primary dark:text-primary-dark">Keep current avatar</Text></Pressable>
              </View>
            </View>}
            <View className="flex-row flex-wrap gap-3">
              <View className="flex-1">
                <Field editable={!update.isPending} scope="app"
                  label="First name"
                  value={firstName}
                  onChangeText={(value) => { setFirstName(value); clearError('firstName'); }}
                  ref={(input) => { inputs.current.firstName = input; }}
                  onBlur={() => setTouched((value) => ({ ...value, firstName: true }))}
                  error={serverErrors.firstName ?? (attempted || touched.firstName ? errors.firstName : undefined)}
                  maxLength={NAME_MAX_LENGTH}
                  autoCapitalize="words"
                  autoComplete="given-name"
                  textContentType="givenName"
                  returnKeyType="next"
                />
              </View>
              <View className="flex-1">
                <Field scope="app"
                  label="Last name"
                  value={lastName}
                  onChangeText={(value) => { setLastName(value); clearError('lastName'); }}
                  ref={(input) => { inputs.current.lastName = input; }}
                  onBlur={() => setTouched((value) => ({ ...value, lastName: true }))}
                  error={serverErrors.lastName ?? (attempted || touched.lastName ? errors.lastName : undefined)}
                  maxLength={NAME_MAX_LENGTH}
                  autoCapitalize="words"
                  autoComplete="family-name"
                  textContentType="familyName"
                  returnKeyType="next"
                />
              </View>
            </View>

            <Field scope="app"
              label="Bio"
              value={bio}
              onChangeText={(value) => { setBio(value); clearError('bio'); }}
              ref={(input) => { inputs.current.bio = input; }}
              error={serverErrors.bio ?? errors.bio}
              multiline
              maxLength={BIO_MAX_LENGTH}
              autoCapitalize="sentences"
              counter={`${bio.length}/${BIO_MAX_LENGTH}`}
            />

            <PendingWriteNotice pending={update.isPending} />
            {formError ? (
              <Text accessibilityRole="alert" style={{ color: colors.danger }} className="text-[14px]">
                {formError}
              </Text>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
