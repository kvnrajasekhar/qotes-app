import { MonogramAvatar } from '../../../shared/components/MonogramAvatar';
import { MoreHorizontal, Repeat2 } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../../../shared/components/Typography';

import { useThemeColors } from '../../../shared/hooks/useTheme';
import { fonts } from '../../../shared/tokens/typography';
import { formatRelativeTime } from '../../../shared/utils/date-formatter';
import type { QuoteCreator, QuoteItem } from '../types/feed.types';
import { QuoteActionBar } from './QuoteActionBar';

const MAX_VISIBLE_TAGS = 3;
const ICON_SIZE = 20;

export type QuoteCardProps = {
  quote: QuoteItem;
  /** Opens the 5-emotion reaction sheet. */
  onPressReact?: (quote: QuoteItem) => void;
  onPressRepost?: (quote: QuoteItem) => void;
  /** Fired after the optimistic toggle with the new saved state. */
  onToggleSave?: (quote: QuoteItem, saved: boolean) => void;
  onPressMore?: (quote: QuoteItem) => void;
  onPressUser?: (creator: QuoteCreator) => void;
  /** Tapping the quote body, e.g. to open the detail screen. */
  onPressQuote?: (quote: QuoteItem) => void;
  /** Username of someone who requoted this quote to their profile; renders a context banner. */
  requotedBy?: string;
};

function QuoteCardBase({
  quote,
  onPressReact,
  onPressRepost,
  onToggleSave,
  onPressMore,
  onPressUser,
  onPressQuote,
  requotedBy,
}: QuoteCardProps) {
  const { colors } = useThemeColors('app');

  const time = formatRelativeTime(quote.createdAt);
  const visibleTags = quote.tags.slice(0, MAX_VISIBLE_TAGS);
  const hiddenTags = quote.tags.length - visibleTags.length;

  return (
    <View
      testID={`quote-card-${quote._id}`}
      role="article"
      accessibilityLabel={`${quote.author}, quote posted by ${quote.creator.username}, ${time}`}
      className="w-full max-w-[640px] self-center border-b border-hairline bg-page px-4 pb-3 pt-4 md:px-6 md:py-6 dark:border-hairline-dark dark:bg-page-dark"
    >
      {requotedBy ? (
        <View className="mb-2 flex-row items-center gap-2" accessibilityLabel={`Requoted by ${requotedBy}`}>
          <Repeat2 size={14} color={colors.textMuted} />
          <Text className="text-[12px] font-medium text-muted dark:text-muted-dark">@{requotedBy} requoted</Text>
        </View>
      ) : null}

      {/* Header */}
      <View className="flex-row items-center justify-between">
        <Pressable
          onPress={() => onPressUser?.(quote.creator)}
          accessibilityRole="button"
          accessibilityLabel={`View @${quote.creator.username}`}
          className="min-h-11 min-w-11 min-h-11 min-w-0 flex-1 flex-row items-center gap-3 active:opacity-70"
        >
          <MonogramAvatar username={quote.creator.username} avatarUrl={quote.creator.avatarUrl} size={40} />
          <Text numberOfLines={1} className="shrink text-[14px] font-semibold text-primary dark:text-primary-dark">
            @{quote.creator.username}
          </Text>
          {time ? <Text className="text-[13px] text-muted dark:text-muted-dark">· {time}</Text> : null}
        </Pressable>
        <Pressable
          onPress={() => onPressMore?.(quote)}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="More options"
          className="min-h-11 min-w-11 h-9 w-9 items-center justify-center active:opacity-60"
        >
          <MoreHorizontal size={ICON_SIZE} color={colors.textMuted} />
        </Pressable>
      </View>

      {/* Body */}
      <Pressable className="min-h-11 min-w-11"
        onPress={() => onPressQuote?.(quote)}
        disabled={!onPressQuote}
        accessibilityRole={onPressQuote ? 'button' : undefined}
        accessibilityLabel={`Quote by ${quote.author}: ${quote.text}`}
      >
        <Text
          maxFontSizeMultiplier={1.6}
          style={{ fontFamily: fonts.serif }}
          className="mt-3 text-quote-feed md:text-quote-feed-wide text-primary dark:text-primary-dark"
        >
          {`\u201C${quote.text}\u201D`}
        </Text>
        <Text className="mt-2 text-sm font-medium text-secondary dark:text-secondary-dark">
          {`\u2014 ${quote.author}`}
        </Text>
      </Pressable>

      {/* Taxonomy */}
      {(quote.category || visibleTags.length > 0) && (
        <View className="mt-3 flex-row flex-wrap items-center gap-2">
          {quote.category ? (
            <View className="rounded-full bg-neutral-100 px-3 py-1 dark:bg-neutral-900">
              <Text className="text-xs text-secondary dark:text-secondary-dark">{quote.category}</Text>
            </View>
          ) : null}
          {visibleTags.map((tag) => (
            <View key={tag} className="rounded-full border border-hairline px-3 py-1 dark:border-hairline-dark">
              <Text className="text-xs text-muted dark:text-muted-dark">{tag}</Text>
            </View>
          ))}
          {hiddenTags > 0 ? (
            <Text className="text-xs text-muted dark:text-muted-dark">+{hiddenTags}</Text>
          ) : null}
        </View>
      )}

      {/* Action bar */}
      <View className="mt-3">
        <QuoteActionBar
          quote={quote}
          onPressReact={onPressReact}
          onPressRepost={onPressRepost}
          onToggleSave={onToggleSave}
        />
      </View>
    </View>
  );
}

export const QuoteCard = memo(QuoteCardBase);
