import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import type { CommentItem } from '../../../core/api/v1/comments.api';
import { MonogramAvatar } from '../../../shared/components/MonogramAvatar';
import { Text } from '../../../shared/components/Typography';
import { formatRelativeTime } from '../../../shared/utils/date-formatter';

export function ProfileReplyCard({ comment }: { comment: CommentItem }) {
  const router = useRouter();
  return (
    <View role="article" className="border-b border-hairline px-4 py-4 dark:border-hairline-dark">
      <View className="flex-row items-center gap-3">
        <MonogramAvatar username={comment.author.username} avatarUrl={comment.author.avatarUrl} size={32} />
        <Text className="flex-1 font-semibold text-primary dark:text-primary-dark">@{comment.author.username}</Text>
        <Text className="text-meta text-muted dark:text-muted-dark">{formatRelativeTime(comment.createdAt)}</Text>
      </View>
      <Text className="mt-2 text-meta text-secondary dark:text-secondary-dark">
        {comment.parentComment ? 'Replied to a comment' : 'Replied to a quote'}{comment.isEdited ? ' (edited)' : ''}
      </Text>
      <Text selectable className="mt-2 text-body-ui text-primary dark:text-primary-dark">{comment.text}</Text>
      <Pressable accessibilityRole="link" accessibilityLabel="View reply conversation"
        onPress={() => router.push(`/quote/${comment.quote}`)}
        className="mt-2 min-h-11 min-w-11 justify-center self-start active:opacity-70">
        <Text className="text-label font-semibold text-primary underline dark:text-primary-dark">View conversation</Text>
      </Pressable>
    </View>
  );
}
