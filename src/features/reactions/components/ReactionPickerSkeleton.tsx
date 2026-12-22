import { View } from 'react-native';
import { SkeletonBlock as Block, SkeletonRegion } from '../../../shared/components/Skeleton';

export function ReactionPickerSkeleton() {
  return <SkeletonRegion label="Loading reaction choices">
    {[0, 1, 2, 3, 4].map((index) => <View key={index} className="flex-row items-center gap-4 px-6 py-3">
      <Block width={44} height={44} circle />
      <View className="flex-1 gap-2"><Block width="65%" height={16} /><Block width="90%" height={12} /></View>
      <Block width={32} height={16} />
    </View>)}
  </SkeletonRegion>;
}
