import { Bookmark, ChevronLeft } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, Text, View, type ListRenderItem } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useThemeColors } from '../../../shared/hooks/useTheme';
import { QuoteFeedItem } from '../../feed/components/QuoteFeedItem';
import { useQuoteInteractions } from '../../feed/hooks/useQuoteInteractions';
import type { QuoteItem } from '../../feed/types/feed.types';
import { useSavedQuotes } from '../hooks/useSavedQuotes';

const keyExtractor = (item: QuoteItem) => item._id;

function BookmarksSkeleton() {
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Loading saved quotes"
      className="w-full max-w-md self-center"
    >
      {[0, 1, 2].map((idx) => (
        <View key={idx} className="border-b border-neutral-200 px-4 py-4 dark:border-neutral-800">
          <View className="flex-row items-center gap-2.5">
            <View className="h-9 w-9 rounded-full bg-neutral-200 dark:bg-neutral-800" />
            <View className="h-3.5 w-28 rounded bg-neutral-200 dark:bg-neutral-800" />
          </View>
          <View className="mt-3 h-4 w-full rounded bg-neutral-200 dark:bg-neutral-800" />
          <View className="mt-2 h-4 w-4/5 rounded bg-neutral-200 dark:bg-neutral-800" />
          <View className="mt-3 h-3.5 w-24 rounded bg-neutral-200 dark:bg-neutral-800" />
        </View>
      ))}
    </View>
  );
}

/** V10/Saved: Bookmarks screen backed by GET /collections/default/items. */
export function CollectionsScreen() {
  const router = useRouter();
  const { colors, isDark } = useThemeColors('app');
  const [pulling, setPulling] = useState(false);

  const saved = useSavedQuotes();
  const interactions = useQuoteInteractions();

  const goBack = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/(tabs)')), [router]);

  const onRefresh = useCallback(async () => {
    setPulling(true);
    try {
      await saved.refetch();
    } finally {
      setPulling(false);
    }
  }, [saved]);

  const onEndReached = useCallback(() => {
    if (saved.hasNextPage && !saved.isFetchingNextPage) void saved.fetchNextPage();
  }, [saved]);

  const renderItem: ListRenderItem<QuoteItem> = useCallback(
    ({ item }) => <QuoteFeedItem quote={item} handlers={interactions.handlers} />,
    [interactions.handlers],
  );

  const emptyState = (() => {
    if (saved.isLoading) return <BookmarksSkeleton />;

    if (saved.isError && saved.quotes.length === 0) {
      return (
        <View className="flex-1 items-center justify-center px-8 py-16">
          <Text accessibilityRole="header" style={{ color: colors.text }} className="text-center text-[18px] font-bold">
            Couldn’t load bookmarks
          </Text>
          <Text style={{ color: colors.textMuted }} className="mt-2 text-center text-[14px] leading-5">
            {saved.error instanceof Error ? saved.error.message : 'Something went wrong while fetching your saved quotes.'}
          </Text>
          <Pressable
            onPress={() => void saved.refetch()}
            accessibilityRole="button"
            accessibilityLabel="Try again"
            style={{ backgroundColor: colors.buttonBg }}
            className="mt-6 h-11 items-center justify-center rounded-full px-6 active:opacity-80"
          >
            <Text style={{ color: colors.buttonText }} className="text-[14px] font-bold">
              Try again
            </Text>
          </Pressable>
        </View>
      );
    }

    return (
      <View className="flex-1 items-center justify-center px-8 py-16">
        <Bookmark size={36} color={colors.textMuted} strokeWidth={1.6} />
        <Text accessibilityRole="header" style={{ color: colors.text }} className="mt-4 text-center text-[18px] font-bold">
          No saved quotes yet
        </Text>
        <Text style={{ color: colors.textMuted }} className="mt-2 text-center text-[14px] leading-5">
          Tap the bookmark icon on any quote to save it here for later.
        </Text>
        <Pressable
          onPress={() => router.replace('/(tabs)')}
          accessibilityRole="button"
          accessibilityLabel="Browse feed"
          style={{ borderColor: colors.border, borderWidth: 1 }}
          className="mt-6 h-11 items-center justify-center rounded-full px-6 active:opacity-70"
        >
          <Text style={{ color: colors.text }} className="text-[14px] font-semibold">
            Browse feed
          </Text>
        </Pressable>
      </View>
    );
  })();

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-white dark:bg-black">
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {interactions.sheets}

      <View className="border-b border-neutral-200 dark:border-neutral-800">
        <View className="h-14 w-full max-w-md flex-row items-center gap-3 self-center px-2">
          <Pressable
            onPress={goBack}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            className="h-11 w-11 items-center justify-center active:opacity-60"
          >
            <ChevronLeft size={24} color={colors.text} />
          </Pressable>
          <Text accessibilityRole="header" style={{ color: colors.text }} className="text-[18px] font-bold">
            Bookmarks
          </Text>
        </View>
      </View>

      <View className="w-full max-w-md flex-1 self-center">
        <FlatList
          data={saved.quotes}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          onEndReached={onEndReached}
          onEndReachedThreshold={0.5}
          ListEmptyComponent={emptyState}
          ListFooterComponent={
            saved.isFetchingNextPage ? (
              <View className="py-6">
                <ActivityIndicator color={colors.textMuted} />
              </View>
            ) : undefined
          }
          refreshControl={
            <RefreshControl
              refreshing={pulling}
              onRefresh={onRefresh}
              tintColor={colors.text}
              colors={[colors.text]}
              progressBackgroundColor={colors.background}
            />
          }
          contentContainerStyle={saved.quotes.length === 0 ? { flexGrow: 1 } : { paddingBottom: 24 }}
          initialNumToRender={6}
          windowSize={9}
          showsVerticalScrollIndicator={false}
        />
      </View>
    </SafeAreaView>
  );
}
