import type { QueryClient } from '@tanstack/react-query';
import type { UserProfile } from '../types/profile.types';
import { SESSION_IDENTITY_KEY, type SessionIdentity } from '../../../shared/lib/session';

export function adjustOwnQuoteCount(client: QueryClient, delta: number) {
  const identity = client.getQueryData<SessionIdentity>(SESSION_IDENTITY_KEY);
  if (!identity) return;
  client.setQueriesData<UserProfile>({ queryKey: ['profile'] }, (profile) =>
    profile?._id === identity.userId && profile.stats
      ? { ...profile, stats: { ...profile.stats, quoteCount: Math.max(0, profile.stats.quoteCount + delta) } }
      : profile);
}
