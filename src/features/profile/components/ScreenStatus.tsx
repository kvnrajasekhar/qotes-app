import { Pressable, View } from 'react-native';
import { Text } from '../../../shared/components/Typography';

import { fonts } from '../../../shared/tokens/typography';

type ScreenStatusProps = {
  kind: 'message';
  title: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  secondaryAction?: { label: string; onPress: () => void };
  onBack?: () => void;
};

/** Full-screen error / not-found state shared by the profile screens. */
export function ScreenStatus(props: ScreenStatusProps) {
  return (
    <View className="flex-1 items-center justify-center bg-page px-8 dark:bg-page-dark">
      <Text
        style={{ fontFamily: fonts.serifBold, fontWeight: '700' }}
        className="text-center text-[24px] text-primary dark:text-primary-dark"
      >
        {props.title}
      </Text>
      {props.message ? (
        <Text className="mt-2 text-center text-[15px] leading-6 text-secondary dark:text-secondary-dark">
          {props.message}
        </Text>
      ) : null}
      <View className="mt-6 flex-row flex-wrap justify-center gap-3">
        {props.onBack ? (
          <Pressable
            onPress={props.onBack}
            accessibilityRole="button"
            className="min-h-11 min-w-11 h-11 items-center justify-center rounded-full border border-neutral-900 px-6 active:opacity-80 dark:border-neutral-100"
          >
            <Text className="text-[14px] font-bold text-primary dark:text-primary-dark">Go back</Text>
          </Pressable>
        ) : null}
        {props.onRetry ? (
          <Pressable
            onPress={props.onRetry}
            accessibilityRole="button"
            className="min-h-11 min-w-11 h-11 items-center justify-center rounded-full bg-action px-6 active:opacity-80 dark:bg-white"
          >
            <Text className="text-[14px] font-bold text-white dark:text-black">
              {props.retryLabel ?? 'Try again'}
            </Text>
          </Pressable>
        ) : null}
        {props.secondaryAction ? (
          <Pressable
            onPress={props.secondaryAction.onPress}
            accessibilityRole="button"
            className="min-h-11 min-w-11 h-11 items-center justify-center rounded-full border border-neutral-900 px-6 active:opacity-80 dark:border-neutral-100"
          >
            <Text className="text-[14px] font-bold text-primary dark:text-primary-dark">
              {props.secondaryAction.label}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
