import { QuoteDetailSkeleton, CommentSkeleton } from '../components/QuoteDetailSkeleton';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { MoreHorizontal } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, View, type ListRenderItem } from 'react-native';
import { Text } from '../../../shared/components/Typography';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MonogramAvatar } from '../../../shared/components/MonogramAvatar';
import { useTheme } from '../../../shared/hooks/useTheme';
import { fonts } from '../../../shared/tokens/typography';
import { formatAbsoluteDateTime, formatRelativeTime } from '../../../shared/utils/date-formatter';
import { ScreenStatus } from '../../profile/public';
import { ReactionBreakdown } from '../../reactions';
import { ReactionUsersSheet } from '../../reactions';
import { CommentItem } from '../components/CommentItem';
import { CommentComposer } from '../components/CommentComposer';
import type { CommentItem as Comment } from '../../../core/api/v1/comments.api';
import { EmbeddedQuote } from '../components/EmbeddedQuote';
import { QuoteActionBar } from '../components/QuoteActionBar';
import { useQuoteInteractions } from '../hooks/useQuoteInteractions';
import { useQuote } from '../hooks/useQuote';
import { useComments } from '../hooks/useComments';
import { REACTION_TYPES, type QuoteItem } from '../types/feed.types';
import { formatCount } from '../utils/format';

type DetailTab = 'reactions' | 'comments';
type Row = { kind: 'tabs' } | { kind: 'breakdown' } | { kind: 'comment'; comment: Comment };

const TAB_LABELS: Record<DetailTab, string> = {
  reactions: 'Reactions',
  comments: 'Comments',
};

function DetailTabs({ value, onChange }: { value: DetailTab; onChange: (tab: DetailTab) => void }) {
  return (
    <View
      accessibilityRole="tablist"
      className="flex-row border-b border-neutral-200 bg-white dark:border-neutral-800 dark:bg-black"
    >
      {(Object.keys(TAB_LABELS) as DetailTab[]).map((tab) => {
        const selected = tab === value;
        return (
          <Pressable
            key={tab}
            onPress={() => onChange(tab)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            className="min-h-11 min-w-11 flex-1 items-center active:opacity-70"
          >
            <Text
              className={`py-4 text-[15px] ${
                selected
                  ? 'font-bold text-neutral-900 dark:text-neutral-100'
                  : 'font-medium text-neutral-500 dark:text-neutral-400'
              }`}
            >
              {TAB_LABELS[tab]}
            </Text>
            <View
              className={`h-[2px] w-full ${selected ? 'bg-neutral-900 dark:bg-neutral-100' : 'bg-transparent'}`}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

type QuoteHeroProps = {
  quote: QuoteItem;
  onPressUser: () => void;
  onPressParent: (parent: QuoteItem) => void;
};

function QuoteHero({ quote, onPressUser, onPressParent }: QuoteHeroProps) {
  const time = formatRelativeTime(quote.createdAt);
  const stamp = formatAbsoluteDateTime(quote.createdAt);
  const hasCreator = Boolean(quote.creator.username) && quote.creator.username !== 'unknown';
  const isCommentary = quote.isRequote === true;

  return (
    <View className="px-6 pb-6 pt-6">
      {hasCreator ? (
        <Pressable
          onPress={onPressUser}
          accessibilityRole="button"
          accessibilityLabel={`View @${quote.creator.username}`}
          className="min-h-11 min-w-11 flex-row items-center gap-3 active:opacity-70"
        >
          <MonogramAvatar username={quote.creator.username} avatarUrl={quote.creator.avatarUrl} size={36} />
          <Text className="text-[14px] font-semibold text-neutral-900 dark:text-neutral-100">
            @{quote.creator.username}
          </Text>
          {time ? <Text className="text-[13px] text-neutral-500 dark:text-neutral-400">· {time}</Text> : null}
        </Pressable>
      ) : null}

      {isCommentary ? (
        <>
          <Text selectable className="mt-6 text-[18px] leading-7 text-neutral-900 dark:text-neutral-100">
            {quote.text}
          </Text>
          <View className="mt-4">
            {quote.parent ? <EmbeddedQuote quote={quote.parent} onPress={onPressParent} /> :
              <Text className="text-neutral-600 dark:text-neutral-400">The original quote isn't available.</Text>}
          </View>
        </>
      ) : (
        <>
          <Text
            selectable
            maxFontSizeMultiplier={1.6}
          style={{ fontFamily: fonts.serif, fontSize: 24, lineHeight: 36 }}
            className={`${hasCreator ? 'mt-6' : ''} text-neutral-900 dark:text-neutral-100`}
          >
            {`\u201C${quote.text}\u201D`}
          </Text>
          <Text className="mt-6 text-[16px] font-medium text-neutral-700 dark:text-neutral-300">
            {`\u2014 ${quote.author}`}
          </Text>
        </>
      )}

      {stamp ? (
        <Text className="mt-2 text-[13px] text-neutral-500 dark:text-neutral-400">{stamp}</Text>
      ) : null}

      {(quote.category || quote.tags.length > 0) && (
        <View className="mt-4 flex-row flex-wrap items-center gap-2">
          {quote.category ? (
            <View className="rounded-full bg-neutral-100 px-3 py-1 dark:bg-neutral-900">
              <Text className="text-[13px] text-neutral-700 dark:text-neutral-300">{quote.category}</Text>
            </View>
          ) : null}
          {quote.tags.map((tag) => (
            <View
              key={tag}
              className="rounded-full border border-neutral-200 px-3 py-1 dark:border-neutral-800"
            >
              <Text className="text-[13px] text-neutral-500 dark:text-neutral-400">{tag}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const keyExtractor = (row: Row) => (row.kind === 'comment' ? `comment-${row.comment._id}` : row.kind);

type QuoteDetailScreenProps = { id: string | undefined };

/** V08: one quote in full, with the 5-emotion breakdown and Reactions / Comments tabs. */
export function QuoteDetailScreen({ id }: QuoteDetailScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme('app');
  const { data: quote, isLoading, error, refetch } = useQuote(id);
  const interactions = useQuoteInteractions();

  const params = useLocalSearchParams<{ tab?: string }>();
  const tab: DetailTab = params.tab === 'comments' ? 'comments' : 'reactions';
  const setTab = (tab: DetailTab) => router.setParams({ tab });
  const [usersOpen, setUsersOpen] = useState(false);
  const comments = useComments(quote?._id, tab === 'comments');
  useEffect(() => {
    setUsersOpen(false);
  }, [id]);

  const goBack = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/')), [router]);

  // A plain requote has nothing of its own to show: open the quote it points at.
  useEffect(() => {
    if (quote?.isRequote && !quote.text.trim() && quote.parent) router.replace(`/quote/${quote.parent._id}`);
  }, [quote, router]);

  const rows = useMemo<Row[]>(() => {
    if (tab === 'reactions') return [{ kind: 'tabs' }, { kind: 'breakdown' }];
    return [{ kind: 'tabs' }, ...comments.comments.map((comment): Row => ({ kind: 'comment', comment }))];
  }, [tab, comments.comments]);

  const totalReactions = quote ? REACTION_TYPES.reduce((sum, t) => sum + (quote.reactions[t] ?? 0), 0) : 0;
  const { handlers } = interactions;

  const renderItem: ListRenderItem<Row> = useCallback(
    ({ item }) => {
      if (!quote) return null;
      if (item.kind === 'tabs') return <DetailTabs value={tab} onChange={setTab} />;
      if (item.kind === 'breakdown') {
        return (
          <Pressable
            onPress={() => setUsersOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="See who reacted"
            accessibilityHint="Opens the list of people who reacted"
            className="min-h-11 min-w-11 px-6 py-6 active:opacity-80"
          >
            <Text className="text-[13px] text-neutral-500 dark:text-neutral-400">
              {`${formatCount(totalReactions)} reactions \u00B7 ${formatCount(quote.repostsCount)} echoes \u00B7 ${formatCount(quote.savesCount)} saves`}
            </Text>
            <View className="mt-4">
              <ReactionBreakdown reactions={quote.reactions} userReaction={quote.userReaction} />
            </View>
            <Text className="mt-6 text-[13px] font-semibold text-neutral-900 dark:text-neutral-100">
              See who reacted {'\u203A'}
            </Text>
          </Pressable>
        );
      }
      return <CommentItem comment={item.comment} quoteId={quote._id} />;
    },
    [quote, tab, totalReactions, handlers],
  );

  const topBar = (
    <View
      style={{ paddingTop: insets.top }}
      className="border-b border-neutral-200 bg-white dark:border-neutral-800 dark:bg-black"
    >
      <View className="h-14 w-full max-w-[640px] flex-row items-center justify-between self-center px-3">
        <Pressable
          onPress={goBack}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          className="min-h-11 min-w-11 h-10 w-10 items-center justify-center active:opacity-60"
        >
          <Text style={{ color: colors.text, fontSize: 24, lineHeight: 28 }}>←</Text>
        </Pressable>
        <Text
          accessibilityRole="header"
          className="text-[17px] font-bold text-neutral-900 dark:text-neutral-100"
        >
          Quote
        </Text>
        <Pressable
          onPress={() => quote && handlers.onPressMore?.(quote)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="More options"
          disabled={!quote}
          className="min-h-11 min-w-11 h-10 w-10 items-center justify-center active:opacity-60"
        >
          <MoreHorizontal size={22} color={colors.text} />
        </Pressable>
      </View>
    </View>
  );
  if (!quote) {
    if (isLoading)
      return (
        <>
          <StatusBar style={isDark ? 'light' : 'dark'} />
          <QuoteDetailSkeleton top={topBar} />
        </>
      );
    return (
      <ScreenStatus
        kind="message"
        title={error?.status === 404 ? 'Quote not found.' : "Couldn't load this quote."}
        message={error?.status === 404 ? 'It may have been removed.' : error?.message}
        onRetry={error?.status === 404 ? undefined : () => void refetch()}
        onBack={goBack}
      />
    );
  }

  const footer =
    tab !== 'comments' ? null : (
      <View className="px-4 py-6">
        {(comments.isPending && !comments.comments.length) || comments.isFetchingNextPage ? (
          <CommentSkeleton count={comments.comments.length ? 1 : 3} />
        ) : null}
        {comments.error ? (
          <>
            <Text accessibilityRole="alert" style={{ color: colors.danger }}>
              {comments.error.message}
            </Text>
            <Pressable
              accessibilityRole="button"
              className="min-h-11 min-w-11 min-h-11 justify-center"
              onPress={() => void (comments.isFetchNextPageError ? comments.fetchNextPage() : comments.refetch())}
            >
              <Text style={{ color: colors.text }}>Retry comments</Text>
            </Pressable>
          </>
        ) : !comments.isPending && !comments.comments.length ? (
          <Text style={{ color: colors.textMuted }}>No comments yet. Start the conversation.</Text>
        ) : null}
      </View>
    );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      className="flex-1 bg-white dark:bg-black"
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {topBar}

      <View className="w-full max-w-[640px] flex-1 self-center">
        <FlatList
          data={rows}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          stickyHeaderIndices={[1]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          ListHeaderComponent={
            <QuoteHero
              quote={quote}
              onPressUser={() => handlers.onPressUser?.(quote.creator)}
              onPressParent={(parent) => router.push(`/quote/${parent._id}`)}
            />
          }
          ListFooterComponent={footer ?? undefined}
          onEndReached={() => {
            if (tab === 'comments' && comments.hasNextPage && !comments.isFetching && !comments.error) {
              void comments.fetchNextPage();
            }
          }}
          onEndReachedThreshold={0.5}
          showsVerticalScrollIndicator={false}
        />
      </View>

      {/* Fixed bottom action bar: React, Requote, Save, Copy */}
      <View
        style={{ paddingBottom: insets.bottom + 8 }}
        className="border-t border-neutral-200 bg-white pt-3 dark:border-neutral-800 dark:bg-black"
      >
        <View className="w-full max-w-[640px] self-center px-4">
          {tab === 'comments' ? (
            <CommentComposer key={quote._id} quoteId={quote._id} />
          ) : (
            <QuoteActionBar
              quote={quote}
              variant="stacked"
              onPressReact={handlers.onPressReact}
              onPressRepost={handlers.onPressRepost}
              onToggleSave={handlers.onToggleSave}
            />
          )}
        </View>
      </View>

      <ReactionUsersSheet
        quoteId={usersOpen ? quote._id : null}
        reactions={quote.reactions}
        onClose={() => setUsersOpen(false)}
      />
      {interactions.sheets}
    </KeyboardAvoidingView>
  );
}
