import { SavedQuoteCard } from '../components/SavedQuoteCard';
import { Bookmark, ChevronLeft } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback } from 'react';
import { Pressable, View, type ListRenderItem } from 'react-native';
import { Text } from '../../../shared/components/Typography';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LazyFlatList } from '../../../shared/components/LazyFlatList';
import { useThemeColors } from '../../../shared/hooks/useTheme';
import { useQuoteInteractions } from '../../feed/public';
import type { QuoteItem } from '../../feed/public';
import { useSavedQuotes } from '../hooks/useSavedQuotes';

const keyExtractor = (item: QuoteItem) => item._id;

/** V10/Saved: Bookmarks screen backed by GET /collections/default/items. */
export function CollectionsScreen() {
  const router = useRouter();
  const { colors, isDark } = useThemeColors('app');

  const saved = useSavedQuotes();
  const interactions = useQuoteInteractions();

  const goBack = useCallback(
    () => (router.canGoBack() ? router.back() : router.replace('/(tabs)')),
    [router],
  );

  const renderItem: ListRenderItem<QuoteItem> = useCallback(
    ({ item }) => <SavedQuoteCard quote={item} handlers={interactions.handlers} />,
    [interactions.handlers],
  );

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-page dark:bg-page-dark">
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {interactions.sheets}

      <View className="border-b border-hairline dark:border-hairline-dark">
        <View className="h-14 w-full max-w-[640px] flex-row items-center gap-3 self-center px-2">
          <Pressable
            onPress={goBack}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            className="min-h-11 min-w-11 h-11 w-11 items-center justify-center active:opacity-60"
          >
            <ChevronLeft size={24} color={colors.text} />
          </Pressable>
          <Text accessibilityRole="header" style={{ color: colors.text }} className="text-[18px] font-bold">
            Bookmarks
          </Text>
        </View>
      </View>

      <View className="w-full max-w-[640px] flex-1 self-center">
        <LazyFlatList
          queryKey={saved.queryKey}
          isFetching={saved.isFetching}
          feed
          data={saved.quotes}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          isLoading={saved.isPending}
          isError={saved.isError}
          error={saved.error}
          isFetchNextPageError={saved.isFetchNextPageError}
          hasNextPage={Boolean(saved.hasNextPage)}
          isFetchingNextPage={saved.isFetchingNextPage}
          fetchNextPage={saved.fetchNextPage}
          refetch={saved.refetch}
          skeletonVariant="quote"
          empty={
            <View className="flex-1 items-center justify-center px-8 py-12">
              <Bookmark size={36} color={colors.textMuted} strokeWidth={1.6} />
              <Text
                accessibilityRole="header"
                style={{ color: colors.text }}
                className="mt-4 text-center text-[18px] font-bold"
              >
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
                className="min-h-11 min-w-11 mt-6 h-11 items-center justify-center rounded-full px-6 active:opacity-70"
              >
                <Text style={{ color: colors.text }} className="text-[14px] font-semibold">
                  Browse feed
                </Text>
              </Pressable>
            </View>
          }
        />
      </View>
    </SafeAreaView>
  );
}
