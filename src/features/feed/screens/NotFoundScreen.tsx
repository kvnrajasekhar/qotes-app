import { Link } from 'expo-router';
import { View } from 'react-native';
import { Text } from '../../../shared/components/Typography';

export function NotFoundScreen() {
  return <View className="flex-1 items-center justify-center gap-4 bg-page px-8 dark:bg-page-dark">
    <Text accessibilityRole="header" className="text-center text-2xl font-semibold text-primary dark:text-primary-dark">This page isn't available.</Text>
    <Text className="text-center text-base text-secondary dark:text-secondary-dark">The link may be incorrect, or the content may have been removed.</Text>
    <Link href="/" className="min-h-11 py-3 text-base font-semibold text-primary underline dark:text-primary-dark">Back to Home</Link>
  </View>;
}
