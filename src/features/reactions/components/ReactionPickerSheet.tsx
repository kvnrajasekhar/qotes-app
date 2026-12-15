import { Check, X } from 'lucide-react-native';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import { Pressable, View } from 'react-native';
import { Text } from '../../../shared/components/Typography';

import { useThemeColors } from '../../../shared/hooks/useTheme';
import { useQuote } from '../../feed/public';
import { formatCount } from '../../feed/public';
import { EMOTION_MATRIX } from '../constants/emotionMatrix';
import { useReactionToggle } from '../hooks/useReactionToggle';

export type ReactionPickerSheetProps = {
  /** Open when set, closed when null. The sheet reads the live quote, so counters update as you tap. */
  quoteId: string | null;
  onClose: () => void;
};


export function ReactionPickerSheet({ quoteId, onClose }: ReactionPickerSheetProps) {
  const { isDark } = useThemeColors('app');
  const query = useQuote(quoteId);
  const quote = query.data;
  const toggle = useReactionToggle();


  const select = (type: (typeof EMOTION_MATRIX)[number]['type']) => {
    if (!quote) return;
    toggle.mutate({ quoteId: quote._id, type, current: quote.userReaction ?? null });
    onClose();
  };

  return (
    <BottomSheet visible={quoteId !== null} onClose={onClose} accessibilityLabel="Choose a reaction">
          {query.isLoading && <Text accessibilityLiveRegion="polite" className="px-6 py-4 text-neutral-600 dark:text-neutral-400">Loading reactions…</Text>}
          {query.error && <View className="px-6 py-4">
            <Text accessibilityRole="alert" className="text-red-700 dark:text-red-400">{query.error.message}</Text>
            <Pressable accessibilityRole="button" className="min-h-11 min-w-11 justify-center" onPress={() => void query.refetch()}>
              <Text className="text-neutral-900 dark:text-neutral-100">Retry</Text>
            </Pressable>
          </View>}
          <View className="flex-row items-center justify-between px-6 pb-2 pt-2">
            <View className="flex-1">
              <Text accessibilityRole="header" className="text-[18px] font-bold text-neutral-900 dark:text-neutral-100">
                How did this land?
              </Text>
              <Text className="mt-1 text-[13px] text-neutral-500 dark:text-neutral-400">
                One reaction per quote. Tap again to remove it.
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Close"
              className="min-h-11 min-w-11 h-9 w-9 items-center justify-center active:opacity-60"
            >
              <X size={22} color={isDark ? '#FFFFFF' : '#000000'} />
            </Pressable>
          </View>

          {EMOTION_MATRIX.map(({ type, label, hint, Icon, accent }) => {
            const selected = quote?.userReaction === type;
            const tint = isDark ? accent.dark : accent.light;
            const count = quote?.reactions[type] ?? 0;
            return (
              <Pressable
                key={type}
                disabled={toggle.isPending || !quote}
                onPress={() => select(type)}
                accessibilityRole="button"
                accessibilityLabel={`${label}, ${count} reactions${selected ? ', selected' : ''}`}
                accessibilityState={{ selected }}
                className="min-h-11 min-w-11 flex-row items-center gap-4 px-6 py-3 active:bg-neutral-100 dark:active:bg-neutral-900"
              >
                <View
                  style={{ backgroundColor: selected ? tint : 'transparent', borderColor: tint, borderWidth: 1.5 }}
                  className="h-11 w-11 items-center justify-center rounded-full"
                >
                  <Icon size={22} color={selected ? (isDark ? '#000000' : '#FFFFFF') : tint} strokeWidth={2} />
                </View>
                <View className="flex-1">
                  <Text style={{ color: tint }} className="text-[16px] font-bold">
                    {label}
                  </Text>
                  <Text className="text-[13px] text-neutral-500 dark:text-neutral-400">{hint}</Text>
                </View>
                {selected ? <Check size={20} color={tint} strokeWidth={2.6} /> : null}
                <Text
                  style={{ fontVariant: ['tabular-nums'] }}
                  className="min-w-[36px] text-right text-[14px] font-medium text-neutral-600 dark:text-neutral-400"
                >
                  {formatCount(count)}
                </Text>
              </Pressable>
            );
          })}
    </BottomSheet>
  );
}
