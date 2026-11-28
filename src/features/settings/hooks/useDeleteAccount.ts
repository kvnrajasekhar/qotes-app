import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { userApiV1 } from '../../../core/api/v1/user.api';
import { clearPersistentCache } from '../../../shared/lib/storage';
import { useAuth } from '../../auth';

export type AccountDeletionDeps = {
  deleteAccount: () => Promise<void>;
  signOut: () => Promise<void>;
  clearPersistentCache: () => void;
  clearQueryCache: () => void;
  navigateSignedOut: () => void;
};

/** Pure lifecycle sequence for deleting an account and wiping local session/caches. */
export async function executeAccountDeletion(deps: AccountDeletionDeps): Promise<void> {
  await deps.deleteAccount();
  await deps.signOut();
  try {
    deps.clearPersistentCache();
  } catch (cacheError) {
    console.error('Could not clear persistent cache after account deletion.', cacheError);
  }
  deps.clearQueryCache();
  deps.navigateSignedOut();
}

/**
 * Deletes the signed-in user's account, clears credentials and all caches,
 * and returns to the signed-out app shell.
 */
export function useDeleteAccount() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { signOut } = useAuth();
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | undefined>();

  const deleteAccount = async (): Promise<boolean> => {
    if (isDeleting) return false;
    setIsDeleting(true);
    setErrorMessage(undefined);

    try {
      await executeAccountDeletion({
        deleteAccount: userApiV1.deleteAccount,
        signOut,
        clearPersistentCache,
        clearQueryCache: () => queryClient.clear(),
        navigateSignedOut: () => router.replace('/(tabs)'),
      });
      return true;
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Could not delete your account. Please try again.');
      return false;
    } finally {
      setIsDeleting(false);
    }
  };

  const clearError = () => setErrorMessage(undefined);

  return { deleteAccount, isDeleting, errorMessage, clearError };
}
