import { useCallback, useState, type ReactElement, type ReactNode } from 'react';
import { FlatList, RefreshControl, View, type ListRenderItem } from 'react-native';

import { useThemeColors } from '../hooks/useTheme';
import { ListSkeleton, type SkeletonVariant } from './ListSkeleton';
import { RequestState } from './RequestState';
import type { QueryKey } from '@tanstack/react-query';

export function shouldFetchNextPage(state: {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isLoading?: boolean;
}): boolean {
  return Boolean(state.hasNextPage && !state.isFetchingNextPage && !state.isLoading);
}

export type LazyFlatListProps<T> = {
  feed?: boolean;
  queryKey?: QueryKey;
  isFetching?: boolean;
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
  queryKey,
  isFetching,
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
      return null;
    }
    return <View>{empty}</View>;
  })();

  return (
    <FlatList
      role={feed ? 'feed' : 'list'}
      accessibilityLabel={feed ? 'Quote feed' : undefined}
      accessibilityState={{ busy: isFetching ?? (isLoading || isFetchingNextPage || pulling) }}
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
      ListHeaderComponent={<View>{header}{data.length > 0 && <RequestState hasContent fetching={isFetching ?? (isFetchingNextPage || pulling)} queryKey={queryKey} onRetry={refetch} />}</View>}
      ListEmptyComponent={<RequestState pending={isLoading} fetching={isFetching ?? isLoading} error={isError && !errorFallback ? error : undefined} queryKey={queryKey} onRetry={refetch}>{emptyComponent}</RequestState>}
      ListFooterComponent={
        isError && data.length > 0 ? (
          <RequestState hasContent error={error ?? new Error('Could not load content.')} queryKey={queryKey}
            onRetry={isFetchNextPageError ? fetchNextPage : refetch} />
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
