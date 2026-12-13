import { View } from 'react-native';
import { SkeletonBlock as Block, SkeletonRegion } from '../../../shared/components/Skeleton';

export function ActivitySkeleton({ count = 6 }: { count?: number }) {
  return (
    <SkeletonRegion label="Loading activity">
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          className="flex-row items-center gap-4 border-b border-neutral-200 px-4 py-4 dark:border-neutral-800"
        >
          <Block width={40} height={40} circle />
          <View className="flex-1 gap-2">
            <Block width="90%" />
            <Block width="70%" />
            <Block width="45%" height={12} />
          </View>
          <Block width={56} height={12} />
        </View>
      ))}
    </SkeletonRegion>
  );
}
