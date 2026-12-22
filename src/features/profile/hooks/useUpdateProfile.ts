import { useMutation, useQueryClient } from '@tanstack/react-query';

import { ApiRequestError } from '../../../core/api/client';
import { showGlobalNotice } from '../../../shared/stores/global-error-toast.store';
import { userApiV1 } from '../../../core/api/v1/user.api';
import type { UpdateProfileInput, UserProfile } from '../types/profile.types';
import { profileKeys } from './profileKeys';

type Variables = UpdateProfileInput & { username: string };

export function useUpdateProfile() {
  const queryClient = useQueryClient();

  return useMutation<UserProfile, ApiRequestError, Variables>({
    mutationFn: async ({ username, avatar, firstName, lastName, bio }) => {
      await userApiV1.updateProfile({ firstName: firstName.trim(), lastName: lastName.trim(), bio: bio.trim() });
      if (avatar) {
        try { await userApiV1.uploadAvatar(avatar); }
        catch (error) {
          if (error instanceof ApiRequestError) throw new ApiRequestError(error.status, error.message, undefined, undefined,
            [{ field: 'avatar', message: `Profile text was saved, but the photo could not be uploaded. Your selection is kept; try Save again. ${error.message}` }]);
          throw error;
        }
      }
      // Re-read so the cache holds exactly what the server stored (including the new avatar URL).
      try { return await userApiV1.getProfile(username); }
      catch (error) {
        if (error instanceof ApiRequestError) throw new ApiRequestError(error.status, 'Your changes were saved, but the profile could not be reloaded. Check your profile before saving again.');
        throw error;
      }
    },
    onSuccess: (profile) => {
      showGlobalNotice('Profile updated. Your changes are saved.');
      queryClient.setQueryData(profileKeys.user(profile.username), profile);
      queryClient.setQueryData(profileKeys.current(profile._id), profile);
      // Rows and cards elsewhere embed this user's name/avatar.
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
      void queryClient.invalidateQueries({ queryKey: ['profile', 'quotes'] });
      void queryClient.invalidateQueries({ queryKey: profileKeys.followLists });
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: profileKeys.currentRoot });
      void queryClient.invalidateQueries({ queryKey: ['profile', 'user'] });
    },
  });
}
