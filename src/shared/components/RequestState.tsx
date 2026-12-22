import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useQueryClient, type QueryKey } from '@tanstack/react-query';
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

export function PendingWriteNotice({ pending }: { pending: boolean }) {
  const seconds = useElapsed(pending);
  if (!pending || seconds < 8) return null;
  return <View className="gap-2 bg-surface px-4 py-4 dark:bg-surface-dark">
    <Text accessibilityLiveRegion="polite" className="text-body-ui font-semibold text-primary dark:text-primary-dark">Still waiting for confirmation…</Text>
    <Text className="text-label text-secondary dark:text-secondary-dark">{`Waiting ${seconds}s. Your connection or Qotes may be slow. Keep this screen open and avoid submitting again while we wait for the result.`}</Text>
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

/** Keeps cached content outside this region while explaining pending, failed and paused reads. */
export function RequestState({ enabled = true, pending = false, fetching = false, error, hasContent = false, queryKey, onRetry, children }: {
  enabled?: boolean; pending?: boolean; fetching?: boolean; error?: unknown; hasContent?: boolean; queryKey?: QueryKey;
  onRetry?: () => unknown; children?: ReactNode;
}) {
  const online = useOnline();
  const client = useQueryClient();
  const router = useRouter();
  const identity = JSON.stringify(queryKey ?? []);
  const seconds = useElapsed(fetching && online, identity);
  const [paused, setPaused] = useState(false);
  useEffect(() => { if (fetching) setPaused(false); }, [fetching]);
  useEffect(() => setPaused(false), [identity]);
  const retry = () => { setPaused(false); return onRetry?.(); };
  const back = () => router.canGoBack() ? router.back() : router.replace('/');
  if (!enabled) return <>{children}</>;
  if (!online) {
    if (!hasContent) return <RequestError error={error} online={false} onRetry={retry} onBack={back} />;
    return <OfflineNotice />;
  }
  if (error && !fetching) return <RequestError error={error} onRetry={onRetry ? retry : undefined} onBack={back} />;
  if (paused || (fetching && seconds >= 8)) return <View className="gap-2 bg-surface px-4 py-4 dark:bg-surface-dark">
    <Text accessibilityLiveRegion="polite" className="text-body-ui font-semibold text-primary dark:text-primary-dark">{paused ? 'Loading paused.' : 'Still loading…'}</Text>
    <Text className="text-label text-secondary dark:text-secondary-dark">{paused ? 'Read what is already loaded, or try again when you are ready.' : `Waiting ${seconds}s. Your connection or Qotes may be slow. You can keep reading loaded content.`}</Text>
    <View className="flex-row flex-wrap gap-4">
      {paused ? <Pressable accessibilityRole="button" onPress={retry} className="min-h-11 min-w-11 justify-center py-2"><Text className="text-label font-semibold text-primary dark:text-primary-dark">Try again</Text></Pressable> : queryKey ? <Pressable accessibilityRole="button" onPress={() => { setPaused(true); void client.cancelQueries({ queryKey, exact: true }); }} className="min-h-11 min-w-11 justify-center py-2"><Text className="text-label font-semibold text-primary dark:text-primary-dark">Pause loading</Text></Pressable> : null}
      <Pressable accessibilityRole="button" onPress={back} className="min-h-11 min-w-11 justify-center py-2"><Text className="text-label font-semibold text-primary dark:text-primary-dark">Go back</Text></Pressable>
    </View>
  </View>;
  return <>{pending || !hasContent ? children : null}</>;
}
