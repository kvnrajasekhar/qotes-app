import { View, useWindowDimensions } from 'react-native';
import { SkeletonBlock as Block, SkeletonRegion } from './Skeleton';

export type SkeletonVariant = 'quote' | 'user' | 'compact' | 'row';
type ListSkeletonProps = { variant?: SkeletonVariant; count?: number; action?: boolean };

export function ListSkeleton({ variant = 'quote', count, action = true }: ListSkeletonProps) {
  const { width } = useWindowDimensions();
  const rowCount = count ?? (variant === 'quote' && width >= 768 ? 3 : 4);
  return (
    <SkeletonRegion label={variant === 'quote' ? 'Loading quotes' : 'Loading list'}>
      <View className="w-full">
        {Array.from({ length: rowCount }, (_, index) =>
          variant === 'quote' ? (
            <View
              key={index}
              className="gap-4 border-b border-neutral-200 p-4 md:p-6 dark:border-neutral-800"
            >
              <View className="flex-row items-center gap-3">
                <Block width={40} height={40} circle />
                <Block width={120} height={16} />
                <Block width={48} height={12} />
              </View>
              <View className="gap-3">
                <Block height={20} />
                <Block width="92%" height={20} />
                <Block width="64%" height={20} />
              </View>
              <Block width={96} height={16} />
              {action && (
                <View className="flex-row justify-between">
                  {[0, 1, 2, 3].map((i) => (
                    <Block key={i} width={44} height={20} />
                  ))}
                </View>
              )}
            </View>
          ) : (
            <View
              key={index}
              className="flex-row items-center gap-4 border-b border-neutral-200 px-4 py-4 dark:border-neutral-800"
            >
              {variant !== 'row' && <Block width={40} height={40} circle />}
              <View className="flex-1 gap-2">
                <Block width="70%" />
                <Block width="45%" height={12} />
              </View>
              {action && variant !== 'compact' && (
                <Block width={variant === 'user' ? 88 : 64} height={32} circle />
              )}
            </View>
          ),
        )}
      </View>
    </SkeletonRegion>
  );
}
