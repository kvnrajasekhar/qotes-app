import { Pressable, View } from 'react-native';
import { Text } from '../../../shared/components/Typography';

import type { ProfileTabKey } from '../types/profile.types';

const LABELS: Record<ProfileTabKey, string> = { posts: 'Posts', replies: 'Replies', requotes: 'Requotes' };

type ProfileTabsProps = {
  tabs: readonly ProfileTabKey[];
  value: ProfileTabKey;
  onChange: (tab: ProfileTabKey) => void;
};

/** Underlined segmented control. Has an opaque background so it can stick under the top bar. */
export function ProfileTabs({ tabs, value, onChange }: ProfileTabsProps) {
  return (
    <View
      accessibilityRole="tablist"
      className="flex-row border-b border-hairline bg-page dark:border-hairline-dark dark:bg-page-dark"
    >
      {tabs.map((tab) => {
        const selected = tab === value;
        return (
          <Pressable
            key={tab}
            onPress={() => onChange(tab)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            className="min-h-11 min-w-11 flex-1 items-center active:opacity-70"
          >
            <Text
              className={`px-2 py-4 text-center text-[15px] ${
                selected
                  ? 'font-bold text-primary dark:text-primary-dark'
                  : 'font-medium text-muted dark:text-muted-dark'
              }`}
            >
              {LABELS[tab]}
            </Text>
            <View
              className={`h-[2px] w-full ${selected ? 'bg-neutral-900 dark:bg-neutral-100' : 'bg-transparent'}`}
            />
          </Pressable>
        );
      })}
    </View>
  );
}
