import { Pressable, View } from 'react-native';
import { Text } from './Typography';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useThemeColors } from '../hooks/useTheme';
import { fonts } from '../tokens/typography';

type PlaceholderScreenProps = {
  title: string;
  description: string;
  onBack?: () => void;
};

/** Stand-in for screens that are designed but not built yet. Replace the route delegate when ready. */
export function PlaceholderScreen({ title, description, onBack }: PlaceholderScreenProps) {
  const { colors } = useThemeColors('app');
  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-page dark:bg-page-dark">
      <View className="w-full max-w-md flex-1 self-center px-6">
        <View className="h-14 justify-center">
          {onBack ? (
            <Pressable onPress={onBack} hitSlop={12} accessibilityRole="button" accessibilityLabel="Go back" className="min-h-11 min-w-11 h-10 w-10 justify-center">
              <Text style={{ color: colors.text, fontSize: 32, lineHeight: 36 }}>‹</Text>
            </Pressable>
          ) : null}
        </View>
        <View className="flex-1 items-center justify-center pb-12">
          <Text
            accessibilityRole="header"
            style={{ fontFamily: fonts.serifBold, fontWeight: '700' }}
            className="text-center text-[26px] text-primary dark:text-primary-dark"
          >
            {title}
          </Text>
          <Text className="mt-3 text-center text-[15px] leading-6 text-secondary dark:text-secondary-dark">{description}</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}
