import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { ListSkeleton } from '../../../shared/components/ListSkeleton';
import { SkeletonBlock as Block, SkeletonRegion } from '../../../shared/components/Skeleton';

export function ProfileSkeleton({ top }: { top: ReactNode }) {
  return (
    <View className="flex-1 bg-page dark:bg-page-dark">
      <StatusBar style="light" />
      {top}
      <ScrollView showsVerticalScrollIndicator={false} className="w-full max-w-[640px] flex-1 self-center">
        <SkeletonRegion label="Loading profile">
          <View className="h-12 bg-neutral-900 dark:bg-neutral-800" />
          <View className="gap-3 px-4 pb-4">
            <View className="-mt-12 flex-row items-end justify-between">
              <Block width={80} height={80} circle />
              <Block width={112} height={40} circle />
            </View>
            <Block width="60%" height={28} />
            <Block width="40%" />
            <Block />
            <Block width="80%" />
            <Block width="45%" height={12} />
            <View className="flex-row gap-4">
              {[0, 1, 2].map((i) => (
                <Block key={i} width={80} height={24} />
              ))}
            </View>
          </View>
          <View className="flex-row justify-around border-y border-hairline py-4 dark:border-hairline-dark">
            <Block width={64} />
            <Block width={64} />
          </View>
        </SkeletonRegion>
        <ListSkeleton />
      </ScrollView>
    </View>
  );
}

export function EditProfileSkeleton() {
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      className="w-full max-w-[640px] self-center"
      contentContainerStyle={{ padding: 24, gap: 24 }}
    >
      <SkeletonRegion label="Loading profile form">
        <View className="gap-6">
          <View className="items-center gap-2">
            <Block width={96} height={96} circle />
            <Block width={112} />
          </View>
          <View className="flex-row gap-4">
            {[0, 1].map((i) => (
              <View key={i} className="flex-1 gap-2">
                <Block width={80} height={12} />
                <Block height={48} />
              </View>
            ))}
          </View>
          <View className="gap-2">
            <Block width={48} height={12} />
            <Block height={112} />
            <Block width={48} height={12} />
          </View>
        </View>
      </SkeletonRegion>
    </ScrollView>
  );
}
