import { useCallback, useState, type ReactElement, type ReactNode } from 'react';
import { FlatList, Pressable, RefreshControl, View, type ListRenderItem } from 'react-native';
import { Text } from './Typography';

import { useThemeColors } from '../hooks/useTheme';
import { ListSkeleton, type SkeletonVariant } from './ListSkeleton';

export function shouldFetchNextPage(state: {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isLoading?: boolean;
}): boolean {
  return Boolean(state.hasNextPage && !state.isFetchingNextPage && !state.isLoading);
}

export type LazyFlatListProps<T> = {
  feed?: boolean;
  data: T[];
  renderItem: ListRenderItem<T>;
  keyExtractor: (item: T, index: number) => string;
  isLoading: boolean;
  isError?: boolean;
  isFetchNextPageError?: boolean;
  error?: unknown;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => unknown;
  refetch?: () => unknown;
  empty: ReactNode;
  errorFallback?: ReactNode;
  header?: ReactElement | null;
  skeletonVariant?: SkeletonVariant;
  skeletonCount?: number;
  loadingFallback?: ReactNode;
  loadingMoreFallback?: ReactNode;
  bottomPadding?: number;
  enableRefresh?: boolean;
  initialNumToRender?: number;
  maxToRenderPerBatch?: number;
  windowSize?: number;
};

/**
 * Shared virtualized, cursor-paginated FlatList with skeleton loading, pull-to-refresh,
 * and error/retry handling for all current and upcoming feed/list screens.
 */
export function LazyFlatList<T>({
  feed = false,
  data,
  renderItem,
  keyExtractor,
  isLoading,
  isError = false,
  isFetchNextPageError = false,
  error,
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
  refetch,
  empty,
  errorFallback,
  header,
  skeletonVariant = 'quote',
  skeletonCount,
  loadingFallback,
  loadingMoreFallback,
  bottomPadding = 24,
  enableRefresh = true,
  initialNumToRender = 6,
  maxToRenderPerBatch = 6,
  windowSize = 9,
}: LazyFlatListProps<T>) {
  const { colors } = useThemeColors('app');
  const [pulling, setPulling] = useState(false);

  const onRefresh = useCallback(async () => {
    if (!refetch) return;
    setPulling(true);
    try {
      await refetch();
    } finally {
      setPulling(false);
    }
  }, [refetch]);

  const onEndReached = useCallback(() => {
    if (!isError && shouldFetchNextPage({ hasNextPage, isFetchingNextPage, isLoading })) {
      void fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, isLoading, isError, fetchNextPage]);

  const emptyComponent = (() => {
    if (isLoading) {
      return (
        <View>{loadingFallback ?? <ListSkeleton variant={skeletonVariant} count={skeletonCount} />}</View>
      );
    }
    if (isError && data.length === 0) {
      if (errorFallback) return <View>{errorFallback}</View>;
      return (
        <View className="flex-1 items-center justify-center px-8 py-12">
          <Text
            accessibilityRole="header"
            style={{ color: colors.text }}
            className="text-center text-[17px] font-bold"
          >
            Couldn’t load content
          </Text>
          <Text style={{ color: colors.textMuted }} className="mt-2 text-center text-[14px] leading-5">
            {error instanceof Error ? error.message : 'Something went wrong. Please try again.'}
          </Text>
          {refetch ? (
            <Pressable
              onPress={() => void refetch()}
              accessibilityRole="button"
              accessibilityLabel="Try again"
              style={{ backgroundColor: colors.buttonBg }}
              className="min-h-11 min-w-11 mt-6 h-11 items-center justify-center rounded-full px-6 active:opacity-80"
            >
              <Text style={{ color: colors.buttonText }} className="text-[14px] font-bold">
                Try again
              </Text>
            </Pressable>
          ) : null}
        </View>
      );
    }
    return <View>{empty}</View>;
  })();

  return (
    <FlatList
      role={feed ? 'feed' : 'list'}
      accessibilityLabel={feed ? 'Quote feed' : undefined}
      accessibilityState={{ busy: isLoading || isFetchingNextPage || pulling }}
      data={data}
      renderItem={renderItem}
      keyExtractor={keyExtractor}
      onEndReached={onEndReached}
      onEndReachedThreshold={0.5}
      refreshControl={
        enableRefresh && refetch ? (
          <RefreshControl
            refreshing={pulling}
            onRefresh={onRefresh}
            tintColor={colors.text}
            colors={[colors.text]}
            progressBackgroundColor={colors.background}
          />
        ) : undefined
      }
      ListHeaderComponent={header ?? undefined}
      ListEmptyComponent={emptyComponent}
      ListFooterComponent={
        isError && data.length > 0 ? (
          <View className="px-4 py-4">
            <Text accessibilityRole="alert" style={{ color: colors.danger }}>
              {error instanceof Error ? error.message : 'Could not load content.'}
            </Text>
            <Pressable accessibilityRole="button" className="min-h-11 min-w-11 min-h-11 justify-center"
              onPress={() => void (isFetchNextPageError ? fetchNextPage() : refetch?.())}>
              <Text style={{ color: colors.text }}>{isFetchNextPageError ? 'Retry next page' : 'Retry refresh'}</Text>
            </Pressable>
          </View>
        ) : isFetchingNextPage ? (
          <View>{loadingMoreFallback ?? <ListSkeleton variant={skeletonVariant} count={1} />}</View>
        ) : undefined
      }
      contentContainerStyle={data.length === 0 ? { flexGrow: 1 } : { paddingBottom: bottomPadding }}
      initialNumToRender={initialNumToRender}
      maxToRenderPerBatch={maxToRenderPerBatch}
      windowSize={windowSize}
      removeClippedSubviews
      showsVerticalScrollIndicator={false}
    />
  );
}
