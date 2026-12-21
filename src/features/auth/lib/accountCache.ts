import { clearPersistentCache, feedStorage } from '../../../shared/lib/storage';
import { readSessionIdentity } from '../../../shared/lib/session';
import { clearRecoveryMemory } from '../../../shared/lib/sessionRecovery';

export function prepareAccountCache(token: string) {
  const userId = readSessionIdentity(token)?.userId;
  if (!userId) return;
  const previous = feedStorage.getString('qotes-session-user');
  if (previous && previous !== userId) { clearPersistentCache(); clearRecoveryMemory(); }
  feedStorage.set('qotes-session-user', userId);
}
