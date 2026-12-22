import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { SkeletonBlock as Block, SkeletonRegion } from '../../../shared/components/Skeleton';

export function CommentSkeleton({ count = 3 }: { count?: number }) {
  return (
    <SkeletonRegion label="Loading comments">
      {Array.from({ length: count }, (_, i) => (
        <View key={i} className="flex-row gap-3 border-b border-hairline p-4 dark:border-hairline-dark">
          <Block width={32} height={32} circle />
          <View className="flex-1 gap-3">
            <Block width="45%" height={12} />
            <Block />
            <Block width="75%" />
            <Block width="30%" height={12} />
          </View>
        </View>
      ))}
    </SkeletonRegion>
  );
}

export function QuoteDetailSkeleton({ top }: { top: ReactNode }) {
  return (
    <View className="flex-1 bg-page dark:bg-page-dark">
      {top}
      <ScrollView showsVerticalScrollIndicator={false} className="w-full max-w-[640px] flex-1 self-center">
        <SkeletonRegion label="Loading quote details">
          <View className="gap-4 p-6">
            <View className="flex-row items-center gap-3">
              <Block width={40} height={40} circle />
              <Block width={128} />
            </View>
            <Block height={28} />
            <Block height={28} />
            <Block width="70%" height={28} />
            <Block width={112} />
            <Block width="65%" height={12} />
            <View className="flex-row justify-between">
              {[0, 1, 2, 3].map((i) => (
                <Block key={i} width={48} height={24} />
              ))}
            </View>
          </View>
          <View className="flex-row justify-around border-y border-hairline py-4 dark:border-hairline-dark">
            <Block width={80} />
            <Block width={80} />
          </View>
        </SkeletonRegion>
        <SkeletonRegion label="Loading reaction breakdown">
          <View className="gap-4 p-6">
            {[0, 1, 2, 3, 4].map((i) => (
              <View key={i} className="flex-row items-center gap-4">
                <Block width={24} height={24} circle />
                <View className="flex-1">
                  <Block />
                </View>
                <Block width={32} height={12} />
              </View>
            ))}
          </View>
        </SkeletonRegion>
      </ScrollView>
    </View>
  );
}
