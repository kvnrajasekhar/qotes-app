import { ListSkeleton } from '../../../shared/components/ListSkeleton';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { Text } from '../../../shared/components/Typography';
import { SafeAreaView } from 'react-native-safe-area-context';
import { safetySettingsApi, type SafetyEntry } from '../../../core/api/v1/safetySettings.api';
import { safetyApiV1 } from '../../../core/api/v1/safety.api';
import { useThemeColors } from '../../../shared/hooks/useTheme';
import { useCurrentIdentity } from '../../profile/public';

function SafetyList({ kind }: { kind: 'blocks' | 'preferences' }) {
  const { colors } = useThemeColors('app');
  const { identity } = useCurrentIdentity();
  const client = useQueryClient();
  const query = useInfiniteQuery({
    queryKey: ['safety', identity?.userId, kind],
    enabled: Boolean(identity),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => safetySettingsApi.list(kind, pageParam, signal),
    getNextPageParam: (page) => (page.pagination.hasMore ? (page.pagination.cursor ?? undefined) : undefined),
  });
  const mutation = useMutation({
    mutationFn: (entry: SafetyEntry) =>
      kind === 'blocks'
        ? safetyApiV1.unblockUser(entry.targetId)
        : safetySettingsApi.removePreference(entry.id),
    onSuccess: async () => {
      await Promise.all(
        ['safety', 'feed', 'profile', 'search', 'comments', 'notifications', 'quote', 'saved-quotes'].map(
          (root) => client.invalidateQueries({ queryKey: [root] }),
        ),
      );
    },
  });
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <View className="mt-6">
      <Text accessibilityRole="header" style={{ color: colors.text }} className="text-lg font-semibold">
        {kind === 'blocks' ? 'Blocked accounts' : 'Not interested'}
      </Text>
      <Text style={{ color: colors.textMuted }} className="mt-2">
        {kind === 'blocks'
          ? 'Unblocking lets you see and interact with each other again. It does not restore follows.'
          : 'Undo an exclusion to allow this content in Discover again.'}
      </Text>
      {query.isPending && !items.length && <ListSkeleton variant="row" count={3} />}
      {query.error && (
        <View>
          <Text accessibilityRole="alert" style={{ color: colors.danger }}>
            {query.error.message}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void query.refetch()}
            className="min-h-11 min-w-11 min-h-11 justify-center"
          >
            <Text style={{ color: colors.text }}>Retry</Text>
          </Pressable>
        </View>
      )}
      {mutation.error && (
        <Text accessibilityRole="alert" style={{ color: colors.danger }}>
          {mutation.error.message}
        </Text>
      )}
      {!query.isPending && !query.isError && !items.length && (
        <Text style={{ color: colors.textMuted }} className="py-4">
          {kind === 'blocks' ? 'No blocked accounts.' : 'No exclusions saved.'}
        </Text>
      )}
      {items.map((entry) => (
        <View
          key={entry.id}
          className="flex-row items-center gap-4 border-b border-neutral-200 py-4 dark:border-neutral-800"
        >
          <View className="flex-1">
            <Text style={{ color: colors.text }}>{entry.label}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={(kind === 'blocks' ? 'Unblock ' : 'Undo ') + entry.label}
            disabled={mutation.isPending}
            onPress={() => mutation.mutate(entry)}
            className="min-h-11 min-w-11 items-center justify-center px-4"
          >
            <Text style={{ color: colors.text }}>
              {mutation.isPending && mutation.variables?.id === entry.id
                ? 'Saving…'
                : kind === 'blocks'
                  ? 'Unblock'
                  : 'Undo'}
            </Text>
          </Pressable>
        </View>
      ))}
      {query.isFetchingNextPage && <ListSkeleton variant="row" count={1} />}
      {query.hasNextPage && !query.isFetchingNextPage && (
        <Pressable
          accessibilityRole="button"
          disabled={query.isFetchingNextPage}
          onPress={() => void query.fetchNextPage()}
          className="min-h-11 min-w-11 min-h-11 justify-center"
        >
          <Text style={{ color: colors.text }}>Load more</Text>
        </Pressable>
      )}
    </View>
  );
}
export function SafetySettingsScreen({ preferencesOnly = false }: { preferencesOnly?: boolean }) {
  const { colors } = useThemeColors('app');
  const router = useRouter();
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView className="w-full max-w-2xl self-center px-4" contentContainerStyle={{ paddingBottom: 32 }}>
        <View className="flex-row items-center gap-4 py-2">
          <Pressable
            accessibilityRole="button"
            onPress={() => router.back()}
            className="min-h-11 min-w-11 justify-center"
          >
            <Text style={{ color: colors.text }}>Back</Text>
          </Pressable>
          <Text accessibilityRole="header" style={{ color: colors.text }} className="text-xl font-bold">
            {preferencesOnly ? 'Content preferences' : 'Safety settings'}
          </Text>
        </View>
        {!preferencesOnly && <SafetyList kind="blocks" />}
        <SafetyList kind="preferences" />
      </ScrollView>
    </SafeAreaView>
  );
}
