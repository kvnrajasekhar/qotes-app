import { SearchEmptyState } from '../components/SearchEmptyState';
import { RequestState } from '../../../shared/components/RequestState';
import { ListSkeleton } from '../../../shared/components/ListSkeleton';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { FlatList, Pressable, View } from 'react-native';
import { Text, TextInput } from '../../../shared/components/Typography';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, X } from 'lucide-react-native';
import type { SearchType, SearchPerson, SearchTag } from '../../../core/api/v1/search.api';
import { MonogramAvatar } from '../../../shared/components/MonogramAvatar';
import { useTheme } from '../../../shared/hooks/useTheme';
import { buildLoginRoute, useAuth } from '../../auth';
import { QuoteFeedItem } from '../components/QuoteFeedItem';
import { useQuoteInteractions } from '../hooks/useQuoteInteractions';
import { useSearch } from '../hooks/useSearch';
import type { QuoteItem } from '../types/feed.types';

type Row =
  | { kind: 'quote'; quote: QuoteItem }
  | { kind: 'user'; user: SearchPerson }
  | { kind: 'tag'; tag: SearchTag };
const TABS: { type: SearchType; label: string }[] = [
  { type: 'quotes', label: 'Quotes' },
  { type: 'users', label: 'People' },
  { type: 'hashtags', label: 'Hashtags' },
];

export function SearchScreen() {
  const router = useRouter();
  const { colors } = useTheme('app');
  const { token } = useAuth();
  const params = useLocalSearchParams<{ q?: string; type?: string }>();
  const initial = typeof params.q === 'string' ? params.q.slice(0, 100) : '';
  const [text, setText] = useState(initial);
  const [q, setQ] = useState(initial.trim());
  const type: SearchType = params.type === 'users' || params.type === 'hashtags' ? params.type : 'quotes';
  const setType = (type: SearchType) => router.setParams({ type });
  const writtenQuery = useRef(initial.trim());
  useEffect(() => { if (initial.trim() !== writtenQuery.current) { setText(initial); setQ(initial.trim()); writtenQuery.current = initial.trim(); } }, [initial]);
  const search = (value: string, nextType: SearchType = type) => {
    const next = value.trim().slice(0, 100);
    writtenQuery.current = next; setText(next); setQ(next); router.setParams({ q: next, type: nextType });
  };
  const trimmed = text.trim();
  const waiting = trimmed !== q;
  useEffect(() => {
    const timer = setTimeout(() => { writtenQuery.current = trimmed; setQ(trimmed); router.setParams({ q: trimmed }); }, 300);
    return () => clearTimeout(timer);
  }, [trimmed]);
  const query = useSearch(q, type, !waiting);
  const interactions = useQuoteInteractions();
  const handlers = {
    ...interactions.handlers,
    onPressReact: (quote: QuoteItem) => {
      if (!token) router.push(buildLoginRoute('/quote/' + quote._id) as Href);
      else interactions.handlers.onPressReact?.(quote);
    },
  };
  const rows = useMemo<Row[]>(() => {
    if (waiting || !q) return [];
    const seen = new Set<string>();
    return (query.data?.pages ?? []).flatMap((page) => {
      const items: Row[] =
        type === 'quotes'
          ? page.quotes.map((quote) => ({ kind: 'quote', quote }))
          : type === 'users'
            ? page.users.map((user) => ({ kind: 'user', user }))
            : page.hashtags.map((tag) => ({ kind: 'tag', tag }));
      return items.filter((row) => {
        const id = row.kind === 'quote' ? row.quote._id : row.kind === 'user' ? row.user._id : row.tag.tag;
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
      });
    });
  }, [query.data, q, type, waiting]);
  const loading = Boolean(trimmed) && (waiting || query.isPending);
  const retry = () => void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch());
  const error = !waiting && q ? query.error : null;
  const loadMore = () => {
    if (!waiting && query.hasNextPage && !query.isFetching && !query.error) void query.fetchNextPage();
  };
  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ backgroundColor: colors.background }} className="flex-1">
      <View className="w-full max-w-[640px] flex-1 self-center">
        <View className="flex-row items-center gap-2 border-b border-hairline px-4 py-2 dark:border-hairline-dark">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            className="min-h-11 min-w-11 h-11 w-11 items-center justify-center"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          >
            <ArrowLeft color={colors.text} size={24} />
          </Pressable>
          <TextInput
            autoFocus
            accessibilityLabel="Search quotes, people, or hashtags"
            placeholder="Search Qotes"
            placeholderTextColor={colors.textMuted}
            value={text}
            onChangeText={setText}
            maxLength={100}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            onSubmitEditing={() => search(trimmed)}
            style={{ color: colors.text }}
            className="min-h-11 min-w-0 flex-1 text-base"
          />
          {text ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              className="min-h-11 min-w-11 h-11 w-11 items-center justify-center"
              onPress={() => {
                search('');
              }}
            >
              <X color={colors.text} size={20} />
            </Pressable>
          ) : null}
        </View>
        <View
          accessibilityRole="tablist"
          className="flex-row border-b border-hairline dark:border-hairline-dark"
        >
          {TABS.map((tab) => (
            <Pressable
              key={tab.type}
              accessibilityRole="tab"
              accessibilityState={{ selected: type === tab.type }}
              onPress={() => setType(tab.type)}
              style={{
                borderBottomColor: type === tab.type ? colors.text : 'transparent',
                borderBottomWidth: 2,
              }}
              className="min-h-11 min-w-11 min-h-11 flex-1 items-center justify-center px-2 py-3"
            >
              <Text
                style={{
                  color: type === tab.type ? colors.text : colors.textMuted,
                }}
                className="font-semibold"
              >
                {tab.label}
              </Text>
            </Pressable>
          ))}
        </View>
        <FlatList
          key={type + ':' + q}
          data={rows}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          keyExtractor={(row) =>
            row.kind === 'quote' ? row.quote._id : row.kind === 'user' ? row.user._id : row.tag.tag
          }
          renderItem={({ item }) => {
            if (item.kind === 'quote') return <QuoteFeedItem quote={item.quote} handlers={handlers} />;
            if (item.kind === 'user')
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={'View @' + item.user.username}
                  onPress={() =>
                    router.push({
                      pathname: '/u/[username]',
                      params: { username: item.user.username },
                    })
                  }
                  className="min-h-11 min-w-11 min-h-11 flex-row items-center gap-3 border-b border-hairline px-4 py-4 dark:border-hairline-dark"
                >
                  <MonogramAvatar username={item.user.username} avatarUrl={item.user.avatarUrl} size={40} />
                  <View className="min-w-0 flex-1">
                    <Text style={{ color: colors.text }} className="font-semibold">
                      @{item.user.username}
                    </Text>
                    {item.user.bio ? <Text style={{ color: colors.textMuted }}>{item.user.bio}</Text> : null}
                  </View>
                </Pressable>
              );
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={'Browse #' + item.tag.tag}
                onPress={() => {
                  search('#' + item.tag.tag, 'quotes');
                }}
                className="min-h-11 min-w-11 min-h-11 border-b border-hairline px-4 py-4 dark:border-hairline-dark"
              >
                <Text style={{ color: colors.text }} className="font-semibold">
                  #{item.tag.tag}
                </Text>
                <Text style={{ color: colors.textMuted }}>{item.tag.usageCount} quotes</Text>
              </Pressable>
            );
          }}
          ListHeaderComponent={rows.length > 0 ? <RequestState hasContent fetching={query.isFetching} error={error} queryKey={query.queryKey} onRetry={retry} /> : undefined}
          ListEmptyComponent={<RequestState enabled={Boolean(trimmed)} pending={loading} fetching={query.isFetching} error={error} queryKey={query.queryKey} onRetry={retry}>
            {loading ? <ListSkeleton variant={type === 'quotes' ? 'quote' : type === 'users' ? 'compact' : 'row'} count={type === 'quotes' ? undefined : 6} action={type === 'quotes'} /> : <SearchEmptyState query={trimmed ? q : ''} type={type} onSearch={search} />}
          </RequestState>}
          ListFooterComponent={
            <View className="px-4 py-4">
              {query.isFetchingNextPage ? (
                <ListSkeleton
                  variant={type === 'quotes' ? 'quote' : type === 'users' ? 'compact' : 'row'}
                  count={1}
                  action={type === 'quotes'}
                />
              ) : null}
              {query.hasNextPage && !query.isFetching && !error ? (
                <Pressable accessibilityRole="button" className="min-h-11 min-w-11 min-h-11 justify-center" onPress={loadMore}>
                  <Text style={{ color: colors.text }}>More results</Text>
                </Pressable>
              ) : null}
            </View>
          }
          onEndReached={loadMore}
          onEndReachedThreshold={0.5}
        />
      </View>
      {interactions.sheets}
    </SafeAreaView>
  );
}
