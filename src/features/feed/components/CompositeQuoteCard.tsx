import { MoreHorizontal } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../../../shared/components/Typography';

import { MonogramAvatar } from '../../../shared/components/MonogramAvatar';
import { useThemeColors } from '../../../shared/hooks/useTheme';
import { formatRelativeTime } from '../../../shared/utils/date-formatter';
import type { QuoteHandlers, QuoteItem } from '../types/feed.types';
import { EmbeddedQuote } from './EmbeddedQuote';
import { QuoteActionBar } from './QuoteActionBar';

type CompositeQuoteCardProps = {
  /** A requote with commentary: `text` is the commentary, `parent` is the root quote. */
  quote: QuoteItem;
  handlers?: QuoteHandlers;
  /** Controls whether the original quote citation is shown. */
  showEmbedded?: boolean;
};

/** User A's commentary on top, User B's quote embedded below in a 1px border box. */
function CompositeQuoteCardBase({ quote, handlers = {}, showEmbedded = true }: CompositeQuoteCardProps) {
  const { colors } = useThemeColors('app');
  const time = formatRelativeTime(quote.createdAt);

  return (
    <View
      testID={`composite-card-${quote._id}`}
      role="article"
      accessibilityLabel={`Commentary posted by ${quote.creator.username}, ${time}`}
      className="w-full max-w-[640px] self-center border-b border-hairline bg-page px-4 pb-3 pt-4 dark:border-hairline-dark dark:bg-page-dark"
    >
      <View className="flex-row items-center justify-between">
        <Pressable
          onPress={() => handlers.onPressUser?.(quote.creator)}
          accessibilityRole="button"
          accessibilityLabel={`View @${quote.creator.username}`}
          className="min-h-11 min-w-11 flex-1 flex-row items-center gap-3 active:opacity-70"
        >
          <MonogramAvatar username={quote.creator.username} avatarUrl={quote.creator.avatarUrl} size={36} />
          <Text numberOfLines={1} className="shrink text-[14px] font-semibold text-primary dark:text-primary-dark">
            @{quote.creator.username}
          </Text>
          {time ? <Text className="text-[13px] text-muted dark:text-muted-dark">· {time}</Text> : null}
        </Pressable>
        <Pressable
          onPress={() => handlers.onPressMore?.(quote)}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="More options"
          className="min-h-11 min-w-11 h-9 w-9 items-center justify-center active:opacity-60"
        >
          <MoreHorizontal size={20} color={colors.textMuted} />
        </Pressable>
      </View>

      <Pressable className="min-h-11 min-w-11"
        onPress={() => handlers.onPressQuote?.(quote)}
        disabled={!handlers.onPressQuote}
        accessibilityRole={handlers.onPressQuote ? 'button' : undefined}
      >
        <Text className="mt-3 text-[16px] leading-6 text-primary dark:text-primary-dark">{quote.text}</Text>
      </Pressable>

      {showEmbedded && quote.parent ? (
        <View className="mt-3">
          <EmbeddedQuote quote={quote.parent} onPress={handlers.onPressQuote} />
        </View>
      ) : quote.isRequote ? <Text className="mt-3 text-secondary dark:text-secondary-dark">The original quote isn't available.</Text> : null}

      <View className="mt-3">
        <QuoteActionBar
          quote={quote}
          onPressReact={handlers.onPressReact}
          onPressRepost={handlers.onPressRepost}
          onToggleSave={handlers.onToggleSave}
        />
      </View>
    </View>
  );
}

export const CompositeQuoteCard = memo(CompositeQuoteCardBase);
