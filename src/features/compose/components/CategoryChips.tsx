import { Pressable, ScrollView } from 'react-native';
import { Text } from '../../../shared/components/Typography';

import { COMPOSE_CATEGORIES } from '../types/compose.types';

type CategoryChipsProps = {
  value: string | null;
  /** Tapping the selected chip clears the choice. */
  disabled?: boolean;
  onChange: (category: string | null) => void;
};

export function CategoryChips({ value, onChange, disabled = false }: CategoryChipsProps) {
  return (
    <ScrollView
      horizontal
      nestedScrollEnabled
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerClassName="gap-2 pr-6"
    >
      {COMPOSE_CATEGORIES.map((category) => {
        const selected = category === value;
        return (
          <Pressable
            disabled={disabled}
            key={category}
            onPress={() => onChange(selected ? null : category)}
            accessibilityRole="button"
            accessibilityState={{ selected, disabled }}
            accessibilityLabel={`Category ${category}`}
            className={`min-h-11 min-w-11 ${`rounded-full px-4 py-2 active:opacity-80 ${
              selected ? 'bg-action dark:bg-white' : 'bg-neutral-100 dark:bg-neutral-900'
            }`}`}
          >
            <Text
              className={`text-[13px] font-semibold ${
                selected ? 'text-white dark:text-black' : 'text-secondary dark:text-secondary-dark'
              }`}
            >
              {category}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
