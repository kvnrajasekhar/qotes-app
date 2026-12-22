import { OfflineNotice, PendingWriteNotice, RequestState } from '../../../shared/components/RequestState';
import { useDiscardChanges } from '../../../shared/hooks/useDiscardChanges';
import { useSessionTextDraft } from '../../../shared/hooks/useSessionTextDraft';
import { EditProfileSkeleton } from '../components/ProfileSkeleton';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { Text } from '../../../shared/components/Typography';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../../../shared/hooks/useTheme';
import { Field } from '../../auth';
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
  const [avatarError, setAvatarError] = useState<string>();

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
      firstName: !firstName.trim() ? 'First name is required.' : undefined,
      lastName: undefined,
      bio: bio.length > BIO_MAX_LENGTH ? `Bio must be ${BIO_MAX_LENGTH} characters or fewer.` : undefined,
    }),
    [firstName, bio],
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

  const pickAvatar = async () => {
    setAvatarError(undefined);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024) {
        setAvatarError('Choose a JPEG or PNG smaller than 5 MiB.'); return;
      }
      if (asset.mimeType && !['image/jpeg', 'image/png'].includes(asset.mimeType)) {
        setAvatarError('Choose a JPEG or PNG image.'); return;
      }
      setAvatar(asset);
    } catch { setAvatarError('Could not open your photo library. Check photo access and try again.'); }
  };

  const save = () => {
    setAttempted(true);
    if (!profile || errors.firstName || errors.bio || update.isPending) return;
    update.mutate({ username: profile.username, firstName, lastName, bio, avatar },
      { onSuccess: () => { draft.clear(); discard.finish(onDone); } });
  };

  const loading = isLoading || Boolean(profile && !ready);
  const canSave = dirty && !update.isPending && !loading;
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
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ alignItems: 'center', paddingBottom: insets.bottom + 32 }}
        >
          <View className="w-full max-w-[640px] gap-6 px-6 pt-6">
            <Pressable
              onPress={pickAvatar}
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
                Change photo
              </Text>
            </Pressable>

            {avatarError && <Text accessibilityRole="alert" style={{ color: colors.danger }}>{avatarError}</Text>}
            <View className="flex-row flex-wrap gap-3">
              <View className="flex-1">
                <Field scope="app"
                  label="First name"
                  value={firstName}
                  onChangeText={setFirstName}
                  error={attempted ? errors.firstName : undefined}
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
                  onChangeText={setLastName}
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
              onChangeText={setBio}
              error={errors.bio}
              multiline
              maxLength={BIO_MAX_LENGTH}
              autoCapitalize="sentences"
              counter={`${bio.length}/${BIO_MAX_LENGTH}`}
            />

            <PendingWriteNotice pending={update.isPending} />
            {update.isError ? (
              <Text accessibilityRole="alert" style={{ color: '#B91C1C' }} className="text-[14px]">
                {update.error.message}
              </Text>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
