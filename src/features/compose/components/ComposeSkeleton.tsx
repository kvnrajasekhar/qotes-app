import { View } from 'react-native';
import { SkeletonBlock as Block, SkeletonRegion } from '../../../shared/components/Skeleton';

export function ComposeSkeleton({ requote = false }: { requote?: boolean }) {
  return (
    <SkeletonRegion label={requote ? 'Loading requote composer' : 'Loading quote form'}>
      <View className="w-full max-w-[640px] gap-6 self-center p-6">
        <View className="flex-row items-center gap-3">
          <Block width={40} height={40} circle />
          <Block width={112} />
        </View>
        <Block height={160} />
        {requote ? (
          <View className="gap-3 border border-hairline p-4 dark:border-hairline-dark">
            <Block />
            <Block width="80%" />
            <Block width={96} height={12} />
          </View>
        ) : (
          <>
            <View className="gap-2">
              <Block width={80} height={12} />
              <Block height={48} />
            </View>
            <View className="flex-row justify-between">
              {[0, 1, 2].map((i) => (
                <Block key={i} width="28%" height={32} circle />
              ))}
            </View>
            <View className="gap-2">
              <Block width={64} height={12} />
              <Block height={48} />
            </View>
          </>
        )}
      </View>
    </SkeletonRegion>
  );
}
