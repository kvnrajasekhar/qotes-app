import { View } from 'react-native';

export type SkeletonVariant = 'quote' | 'user' | 'compact';

type ListSkeletonProps = {
  variant?: SkeletonVariant;
  count?: number;
};

/**
 * Monochrome loading skeleton for paginated lists (quotes, users, and upcoming activity feeds).
 */
export function ListSkeleton({ variant = 'quote', count = 4 }: ListSkeletonProps) {
  const rows = Array.from({ length: count }, (_, i) => i);

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Loading content"
      className="w-full max-w-md self-center"
    >
      {rows.map((idx) =>
        variant === 'user' ? (
          <View key={idx} className="flex-row items-center gap-3 border-b border-neutral-200 px-4 py-3 dark:border-neutral-800">
            <View className="h-11 w-11 rounded-full bg-neutral-200 dark:bg-neutral-800" />
            <View className="flex-1 gap-2">
              <View className="h-3.5 w-32 rounded bg-neutral-200 dark:bg-neutral-800" />
              <View className="h-3 w-24 rounded bg-neutral-200 dark:bg-neutral-800" />
            </View>
            <View className="h-8 w-20 rounded-full bg-neutral-200 dark:bg-neutral-800" />
          </View>
        ) : variant === 'compact' ? (
          <View key={idx} className="flex-row items-center gap-3 border-b border-neutral-200 px-4 py-3.5 dark:border-neutral-800">
            <View className="h-9 w-9 rounded-full bg-neutral-200 dark:bg-neutral-800" />
            <View className="flex-1 gap-1.5">
              <View className="h-3.5 w-3/4 rounded bg-neutral-200 dark:bg-neutral-800" />
              <View className="h-3 w-1/3 rounded bg-neutral-200 dark:bg-neutral-800" />
            </View>
          </View>
        ) : (
          <View key={idx} className="border-b border-neutral-200 px-4 py-4 dark:border-neutral-800">
            <View className="flex-row items-center gap-2.5">
              <View className="h-9 w-9 rounded-full bg-neutral-200 dark:bg-neutral-800" />
              <View className="h-3.5 w-28 rounded bg-neutral-200 dark:bg-neutral-800" />
            </View>
            <View className="mt-3 h-4 w-full rounded bg-neutral-200 dark:bg-neutral-800" />
            <View className="mt-2 h-4 w-4/5 rounded bg-neutral-200 dark:bg-neutral-800" />
            <View className="mt-3 h-3.5 w-24 rounded bg-neutral-200 dark:bg-neutral-800" />
          </View>
        ),
      )}
    </View>
  );
}
