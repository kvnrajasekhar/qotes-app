import { showGlobalErrorToast, showGlobalNotice } from '../../../shared/stores/global-error-toast.store';
import * as Clipboard from 'expo-clipboard';
import { Bookmark, Check, Clipboard as ClipboardIcon, Repeat2 } from 'lucide-react-native';
import { memo, useCallback, useEffect, useRef, useState, type ComponentType } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { Text } from '../../../shared/components/Typography';

import { EMOTION_BY_TYPE, InsightfulIcon } from '../../reactions';
import { useThemeColors } from '../../../shared/hooks/useTheme';
import { REACTION_TYPES, type QuoteItem } from '../types/feed.types';
import { formatCount } from '../utils/format';

const ICON_SIZE = 20;

type IconComponent = ComponentType<{ size?: number; color?: string; strokeWidth?: number; fill?: string }>;

const InsightfulActionIcon: IconComponent = ({ size, color, strokeWidth }) => (
  <InsightfulIcon size={size} color={color} strokeWidth={strokeWidth} />
);

export type QuoteActionBarProps = {
  quote: QuoteItem;
  copyQuote?: Pick<QuoteItem, 'text' | 'author'>;
  /** "inline": icon + count in a row (cards). "stacked": icon above a label (detail screen). */
  variant?: 'inline' | 'stacked' | 'saved';
  onPressReact?: (quote: QuoteItem) => void;
  onPressRepost?: (quote: QuoteItem) => void;
  /** Fired after the optimistic toggle with the new saved state. */
  onToggleSave?: (quote: QuoteItem, saved: boolean) => void;
};

type ActionProps = {
  Icon: IconComponent;
  label: string;
  /** Text under (stacked) or beside (inline) the icon. */
  caption?: string;
  active?: boolean;
  onPress?: () => void;
  color: string;
  activeColor: string;
  stacked: boolean;
};

function Action({ Icon, label, caption, active = false, onPress, color, activeColor, stacked }: ActionProps) {
  const { width, fontScale } = useWindowDimensions();
  const tint = active ? activeColor : color;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      className={`min-h-11 min-w-11 justify-center active:opacity-60 ${stacked ? 'items-center gap-1' : 'flex-row items-center gap-2'}`}
    >
      <Icon size={ICON_SIZE} color={tint} strokeWidth={active ? 2.4 : 1.8} fill={active ? tint : 'none'} />
      {caption && width >= 340 && fontScale <= 1.3 ? (
        <Text
          style={{ color: tint, fontVariant: ['tabular-nums'] }}
          className={stacked ? 'text-[12px] font-medium' : 'text-[13px] font-medium'}
        >
          {caption}
        </Text>
      ) : null}
    </Pressable>
  );
}

function QuoteActionBarBase({ quote, copyQuote = quote, variant = 'inline', onPressReact, onPressRepost, onToggleSave }: QuoteActionBarProps) {
  const { colors, isDark } = useThemeColors('app');
  const stacked = variant === 'stacked';
  const savedItem = variant === 'saved';
  const emotion = quote.userReaction ? EMOTION_BY_TYPE[quote.userReaction] : undefined;

  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
    },
    [],
  );

  const saved = quote.isSaved === true;
  const reactionTotal = REACTION_TYPES.reduce((sum, type) => sum + (quote.reactions[type] ?? 0), 0);
  const savesCount = Math.max(0, quote.savesCount);

  const handleSave = useCallback(() => {
    onToggleSave?.(quote, !saved);
  }, [saved, quote, onToggleSave]);

  const handleCopy = useCallback(async () => {
    try {
      await Clipboard.setStringAsync(`${copyQuote.text} \u2014 ${copyQuote.author}`);
      setCopied(true);
      showGlobalNotice('Copied to clipboard');
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
      copiedTimer.current = setTimeout(() => setCopied(false), 1500);
    } catch {
      showGlobalErrorToast('Could not copy. Open the quote to select its text.');
      setCopied(false);
    }
  }, [copyQuote.text, copyQuote.author]);

  const shared = { color: colors.textMuted, activeColor: colors.text, stacked };

  return (
    <View role="toolbar" accessibilityLabel="Quote actions" className={`flex-row items-center justify-between ${stacked ? 'px-2' : ''}`}>
      {!savedItem && <Action
        {...shared}
        Icon={emotion?.Icon ?? InsightfulActionIcon}
        activeColor={emotion ? isDark ? emotion.accent.dark : emotion.accent.light : colors.text}
        label={`React, ${reactionTotal} reactions. ${emotion ? 'You reacted ' + emotion.label : 'You have not reacted'}`}
        caption={stacked ? 'React' : formatCount(reactionTotal)}
        active={!!quote.userReaction}
        onPress={() => onPressReact?.(quote)}
      />}
      <Action
        {...shared}
        Icon={Repeat2}
        label={`Requote, ${quote.repostsCount}`}
        caption={savedItem ? 'Requote' : stacked ? `Requote ${formatCount(quote.repostsCount)}` : formatCount(quote.repostsCount)}
        onPress={() => onPressRepost?.(quote)}
      />
      <Action
        {...shared}
        Icon={Bookmark}
        label={saved ? 'Remove from saved' : 'Save'}
        caption={savedItem ? 'Remove' : stacked ? `Save ${formatCount(savesCount)}` : formatCount(savesCount)}
        active={saved}
        onPress={handleSave}
      />
      <Action
        {...shared}
        Icon={copied ? Check : ClipboardIcon}
        label={copied ? 'Copied' : 'Copy quote'}
        caption={stacked || savedItem ? (copied ? 'Copied' : 'Copy') : undefined}
        active={copied}
        onPress={handleCopy}
      />
    </View>
  );
}

export const QuoteActionBar = memo(QuoteActionBarBase);
