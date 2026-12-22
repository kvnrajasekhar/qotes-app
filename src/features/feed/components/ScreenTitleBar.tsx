import { View } from 'react-native';
import { Text } from '../../../shared/components/Typography';

/** Centered title strip used by the secondary feeds ("Following", "Discover"). */
export function ScreenTitleBar({ title }: { title: string }) {
  return (
    <View className="h-14 items-center justify-center border-b border-hairline bg-page dark:border-hairline-dark dark:bg-page-dark">
      <Text accessibilityRole="header" className="text-[17px] font-bold text-primary dark:text-primary-dark">
        {title}
      </Text>
    </View>
  );
}
