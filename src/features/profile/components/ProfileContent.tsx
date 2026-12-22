import { RequestState } from '../../../shared/components/RequestState';
import { SavedQuoteCard } from '../../collections/public';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { FlatList, Pressable, RefreshControl, View, type ListRenderItem } from 'react-native';
import { Text } from '../../../shared/components/Typography';

import { ListSkeleton } from '../../../shared/components/ListSkeleton';
import { useThemeColors } from '../../../shared/hooks/useTheme';
import { QuoteFeedItem } from '../../feed/public';
import { useQuoteInteractions } from '../../feed/public';
import type { QuoteCreator, QuoteItem } from '../../feed/public';
import { useProfileQuotes } from '../hooks/useProfileQuotes';
import type { ProfileTabKey, ViewerProfile } from '../types/profile.types';
import { ProfileTabs } from './ProfileTabs';

type Row = { kind: 'tabs' } | { kind: 'quote'; quote: QuoteItem };

type ProfileContentProps = {
  profile: ViewerProfile;
  /** Fixed bar above the list. */
  top: ReactNode;
  /** Scrolling header (avatar, name, bio, metrics, action). */
  header: ReactNode;
  notice?: ReactNode;
  /** Own profile shows "Saved"; public profiles only show "Quotes". */
  tabs: readonly ProfileTabKey[];
  onRefreshProfile: () => Promise<unknown>;
};

const keyExtractor = (row: Row) => (row.kind === 'tabs' ? 'tabs' : row.quote._id);

function emptyCopy(tab: ProfileTabKey, profile: ViewerProfile): string {
  if (tab === 'saved') return 'Nothing saved yet. Tap the bookmark on a quote to keep it here.';
  return profile.isSelf
    ? "You haven't shared a quote yet."
    : `@${profile.username} hasn't shared any quotes yet.`;
}

/** Shared body of both profile screens: sticky tabs over a paginated quote stream. */
export function ProfileContent({ profile, top, header, notice, tabs, onRefreshProfile }: ProfileContentProps) {
  const router = useRouter();
  const { colors } = useThemeColors('app');
  const params = useLocalSearchParams<{ tab?: string }>();
  const tab: ProfileTabKey = profile.isSelf && params.tab === 'saved' ? 'saved' : 'quotes';
  const setTab = (next: ProfileTabKey) => router.setParams({ tab: next });
  const [pulling, setPulling] = useState(false);

  const stream = useProfileQuotes(profile._id, tab);

  // ListHeaderComponent occupies index 0; index 1 pins the tabs below the fixed top bar.
  const rows = useMemo<Row[]>(
    () => [{ kind: 'tabs' }, ...stream.quotes.map((quote): Row => ({ kind: 'quote', quote }))],
    [stream.quotes],
  );

  const onRefresh = useCallback(async () => {
    setPulling(true);
    try {
      await Promise.all([onRefreshProfile(), stream.refetch()]);
    } finally {
      setPulling(false);
    }
  }, [onRefreshProfile, stream]);

  const onEndReached = useCallback(() => {
    if (stream.hasNextPage && !stream.isFetchingNextPage && !stream.isError) void stream.fetchNextPage();
  }, [stream]);

  const onOpenUser = useCallback(
    (creator: QuoteCreator) => {
      if (creator.username && creator.username.toLowerCase() !== profile.username.toLowerCase()) {
        router.push(`/u/${creator.username}`);
      }
    },
    [router, profile.username],
  );

  const interactions = useQuoteInteractions();
  const handlers = useMemo(
    () => ({ ...interactions.handlers, onPressUser: onOpenUser }),
    [interactions.handlers, onOpenUser],
  );

  const renderItem: ListRenderItem<Row> = useCallback(
    ({ item }) =>
      item.kind === 'tabs' ? (
        <ProfileTabs tabs={tabs} value={tab} onChange={setTab} />
      ) : (
        tab === 'saved' ? <SavedQuoteCard quote={item.quote} handlers={handlers} /> : <QuoteFeedItem quote={item.quote} handlers={handlers} />
      ),
    [tabs, tab, handlers],
  );

  const retry = () => stream.isFetchNextPageError ? stream.fetchNextPage() : stream.refetch();
  const footer = stream.quotes.length === 0 ? <RequestState pending={stream.isPending} fetching={stream.isFetching} error={stream.error} queryKey={stream.queryKey} onRetry={retry}>
    {stream.isPending ? <ListSkeleton variant="quote" /> : <View className="items-center px-8 py-12">
      <Text className="text-center text-body-ui text-secondary dark:text-secondary-dark">{emptyCopy(tab, profile)}</Text>
      <Pressable accessibilityRole="button" onPress={() => router.push(profile.isSelf && tab === 'quotes' ? '/compose' : '/(tabs)')} className="mt-4 min-h-11 min-w-11 justify-center px-4">
        <Text className="text-label font-semibold text-primary dark:text-primary-dark">{profile.isSelf && tab === 'quotes' ? 'Write a quote' : 'Browse feed'}</Text>
      </Pressable>
    </View>}
  </RequestState> : stream.isFetchingNextPage ? <ListSkeleton variant="quote" count={1} /> : null;

  return (
    <View className="flex-1 bg-page dark:bg-page-dark">
      <StatusBar style="light" />
      {interactions.sheets}
      {top}
      {notice}
      <View className="w-full max-w-[640px] flex-1 self-center">
        <FlatList
          role="feed"
          accessibilityLabel="Profile quotes"
          accessibilityState={{ busy: stream.isFetching }}
          data={rows}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          stickyHeaderIndices={[1]}
          ListHeaderComponent={<View>{header}{stream.quotes.length > 0 && <RequestState hasContent fetching={stream.isFetching} error={stream.error} queryKey={stream.queryKey} onRetry={retry} />}</View>}
          ListFooterComponent={footer ?? undefined}
          onEndReached={onEndReached}
          onEndReachedThreshold={0.5}
          refreshControl={
            <RefreshControl
              refreshing={pulling}
              onRefresh={onRefresh}
              tintColor={colors.text}
              colors={[colors.text]}
              progressBackgroundColor={colors.background}
            />
          }
          initialNumToRender={5}
          windowSize={9}
          showsVerticalScrollIndicator={false}
        />
      </View>
    </View>
  );
}
