import { Pressable, View } from 'react-native';
import { Text } from '../../../shared/components/Typography';

import { fonts } from '../../../shared/tokens/typography';

type CategoryEmptyStateProps = { category: string; onClear: () => void };

/** Shown when a category filter has no quotes. */
export function CategoryEmptyState({ category, onClear }: CategoryEmptyStateProps) {
  return (
    <View className="flex-1 items-center justify-center px-8 py-12">
      <Text style={{ fontFamily: fonts.serif }} className="text-center text-xl leading-8 text-primary dark:text-primary-dark">
        {`Nothing in ${category} yet.`}
      </Text>
      <Pressable accessibilityRole="button" onPress={onClear} className="mt-4 min-h-11 min-w-11 justify-center px-4">
        <Text className="text-label font-semibold text-primary dark:text-primary-dark">Show all categories</Text>
      </Pressable>
      <Text className="mt-2 text-center text-sm text-secondary dark:text-secondary-dark">
        Try another category, or be the first to share a quote here.
      </Text>
    </View>
  );
}
