import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import type { QueryKey } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Text } from './Typography';
import { useOnline } from '../hooks/useOnline';

export function requestFailure(error: unknown, online: boolean) {
  const status = error && typeof error === 'object' && 'status' in error ? error.status : undefined;
  if (!online) return { title: 'No connection.', message: 'Reconnect to load content. Previously loaded content and Copy still work.', retry: true };
  if (status === 403) return { title: "You don't have access to this content.", message: 'Go back to choose another page or check that you are using the right account.', retry: false };
  if (status === 404) return { title: "This content isn't available.", message: 'It may have been removed, or the link may be wrong.', retry: false };
  if (status === 429) return { title: 'Too many requests.', message: 'Qotes is limiting requests. Wait a moment, then try again.', retry: true };
  if (typeof status === 'number' && status >= 500) return { title: "Qotes couldn't load this content.", message: 'Something went wrong on our side. Please try again.', retry: true };
  if (status === 0) return { title: "Couldn't reach Qotes.", message: 'Your connection or the service may be unavailable. Check your connection and try again.', retry: true };
  return { title: "Couldn't load content.", message: error instanceof Error ? error.message : 'Please try again. If this continues, return to the feed.', retry: true };
}

export function useElapsed(active: boolean, identity = '') {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    setSeconds(0);
    if (!active) return;
    const start = Date.now();
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => { setSeconds(Math.floor((Date.now() - start) / 1000)); timer = setTimeout(tick, 1000); };
    timer = setTimeout(tick, 1000);
    return () => clearTimeout(timer);
  }, [active, identity]);
  return active ? seconds : 0;
}

export function OfflineNotice({ message = "You're offline. Loaded content and Copy still work. Changes aren't queued; reconnect to try again." }: { message?: string }) {
  const online = useOnline();
  const seconds = useElapsed(!online);
  if (online || seconds < 2) return null;
  return <View className="bg-surface px-4 py-2 dark:bg-surface-dark">
    <Text accessibilityLiveRegion="polite" className="text-caption text-secondary dark:text-secondary-dark">{message}</Text>
  </View>;
}

export function RequestError({ error, online = true, onRetry, onBack, retryLabel = 'Try again' }: {
  error?: unknown; online?: boolean; onRetry?: () => unknown; onBack?: () => void; retryLabel?: string;
}) {
  const failure = requestFailure(error, online);
  const retryAt = error && typeof error === 'object' && 'retryAt' in error && typeof error.retryAt === 'number' ? error.retryAt : 0;
  const [now, setNow] = useState(Date.now);
  const remaining = Math.max(0, Math.ceil((retryAt - now) / 1000));
  useEffect(() => {
    if (!remaining) return;
    const timer = setTimeout(() => setNow(Date.now()), 1000);
    return () => clearTimeout(timer);
  }, [retryAt, remaining]);
  return <View className="gap-2 px-4 py-4">
    <Text accessibilityRole="alert" className="text-body-ui font-semibold text-primary dark:text-primary-dark">{failure.title}</Text>
    <Text className="text-label text-secondary dark:text-secondary-dark">{failure.message}</Text>
    {failure.retry && onRetry ? <Pressable accessibilityRole="button" disabled={!online || remaining > 0}
      accessibilityState={{ disabled: !online || remaining > 0 }} onPress={() => { if (online && Date.now() >= retryAt) void onRetry(); }}
      className="min-h-11 min-w-11 justify-center self-start py-2">
      <Text className="text-label font-semibold text-primary dark:text-primary-dark">{!online ? 'Waiting for connection' : remaining > 0 ? `Try again in ${remaining}s` : retryLabel}</Text>
    </Pressable> : onBack ? <Pressable accessibilityRole="button" onPress={onBack} className="min-h-11 min-w-11 justify-center self-start py-2">
      <Text className="text-label font-semibold text-primary dark:text-primary-dark">Go back</Text>
    </Pressable> : null}
  </View>;
}

/** Keeps existing loading UI and cached content intact, with recovery only for actual failures. */
export function RequestState({ enabled = true, pending = false, fetching = false, error, hasContent = false, onRetry, children }: {
  enabled?: boolean; pending?: boolean; fetching?: boolean; error?: unknown; hasContent?: boolean; queryKey?: QueryKey;
  onRetry?: () => unknown; children?: ReactNode;
}) {
  const online = useOnline();
  const router = useRouter();
  const back = () => router.canGoBack() ? router.back() : router.replace('/');
  if (!enabled) return <>{children}</>;
  if (!online) {
    if (!hasContent) return <RequestError error={error} online={false} onRetry={onRetry} onBack={back} />;
    return <OfflineNotice />;
  }
  if (error && !fetching) return <RequestError error={error} onRetry={onRetry} onBack={back} />;
  return <>{pending || !hasContent ? children : null}</>;
}
