import { Link } from 'expo-router';
import { View } from 'react-native';
import { Text } from '../../../shared/components/Typography';

export function NotFoundScreen() {
  return <View className="flex-1 items-center justify-center gap-4 bg-white px-8 dark:bg-black">
    <Text accessibilityRole="header" className="text-center text-2xl font-semibold text-neutral-900 dark:text-neutral-100">This page isn't available.</Text>
    <Text className="text-center text-base text-neutral-600 dark:text-neutral-400">The link may be incorrect, or the content may have been removed.</Text>
    <Link href="/" className="min-h-11 py-3 text-base font-semibold text-neutral-900 underline dark:text-neutral-100">Back to Home</Link>
  </View>;
}
