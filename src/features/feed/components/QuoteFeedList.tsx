import { useCallback, type ReactElement, type ReactNode } from 'react';
import { type ListRenderItem } from 'react-native';

import { LazyFlatList } from '../../../shared/components/LazyFlatList';
import type { QueryKey } from '@tanstack/react-query';
import type { QuoteHandlers, QuoteItem } from '../types/feed.types';
import { FAB_CLEARANCE } from './FloatingComposeButton';
import { QuoteFeedItem } from './QuoteFeedItem';

type QuoteFeedListProps = {
  queryKey?: QueryKey;
  isFetching?: boolean;
  data: QuoteItem[];
  isLoading: boolean;
  isError?: boolean;
  error?: unknown;
  isFetchNextPageError?: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => unknown;
  refetch: () => unknown;
  handlers: QuoteHandlers;
  /** Rendered (filling the list) when loading has finished and there is nothing to show. */
  empty: ReactNode;
  header?: ReactElement | null;
  /** Extra space under the last row, e.g. FAB_CLEARANCE when a floating button is present. */
  bottomPadding?: number;
};

const keyExtractor = (item: QuoteItem) => item._id;

/** Pull-to-refresh, cursor pagination, skeleton loading, empty states: shared by every quote feed. */
export function QuoteFeedList({
  queryKey,
  isFetching,
  data,
  isLoading,
  isError,
  error,
  isFetchNextPageError,
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
  refetch,
  handlers,
  empty,
  header,
  bottomPadding = FAB_CLEARANCE,
}: QuoteFeedListProps) {
  const renderItem: ListRenderItem<QuoteItem> = useCallback(
    ({ item }) => <QuoteFeedItem quote={item} handlers={handlers} />,
    [handlers],
  );

  return (
    <LazyFlatList
      feed
      queryKey={queryKey}
      isFetching={isFetching}
      data={data}
      renderItem={renderItem}
      keyExtractor={keyExtractor}
      isLoading={isLoading}
      isError={isError}
      error={error}
      isFetchNextPageError={isFetchNextPageError}
      hasNextPage={hasNextPage}
      isFetchingNextPage={isFetchingNextPage}
      fetchNextPage={fetchNextPage}
      refetch={refetch}
      empty={empty}
      header={header}
      skeletonVariant="quote"
      bottomPadding={bottomPadding}
      initialNumToRender={5}
      maxToRenderPerBatch={6}
      windowSize={9}
    />
  );
}
