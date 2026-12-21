import { CommentSkeleton } from './QuoteDetailSkeleton';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../../../shared/components/Typography';
import { useRouter } from 'expo-router';
import type { CommentItem as Comment } from '../../../core/api/v1/comments.api';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { MonogramAvatar } from '../../../shared/components/MonogramAvatar';
import { useThemeColors } from '../../../shared/hooks/useTheme';
import { formatRelativeTime } from '../../../shared/utils/date-formatter';
import { useAuth } from '../../auth';
import { useCurrentIdentity } from '../../profile/public';
import { useComments, useCommentMutation } from '../hooks/useComments';
import { CommentComposer } from './CommentComposer';
import { useSessionTextDraft } from '../../../shared/hooks/useSessionTextDraft';

export function CommentItem({
  comment,
  quoteId,
  isReply = false,
}: {
  comment: Comment;
  quoteId: string;
  isReply?: boolean;
}) {
  const router = useRouter();
  const { colors } = useThemeColors('app');
  const { token } = useAuth();
  const { identity } = useCurrentIdentity();
  const own = Boolean(token && identity?.userId === comment.author._id);
  const [editing, setEditing] = useState(false);
  const [replying, setReplying] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const mutation = useCommentMutation(quoteId);
  const contextDraft = useSessionTextDraft(identity?.userId, `comment-context-${quoteId}-${comment._id}`,
    Boolean(token) && !comment.isDeleted, editing || replying || expanded,
    { editing: String(editing), replying: String(replying), expanded: String(expanded) }, (fields) => {
      setEditing(own && fields.editing === 'true');
      setReplying(!isReply && fields.replying === 'true');
      setExpanded(fields.expanded === 'true');
    });
  return (
    <View className="border-b border-neutral-200 px-4 py-4 dark:border-neutral-800">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={'View @' + comment.author.username}
        onPress={() =>
          router.push({
            pathname: '/u/[username]',
            params: { username: comment.author.username },
          })
        }
        className="min-h-11 min-w-11 min-h-11 flex-row items-center gap-2"
      >
        <MonogramAvatar username={comment.author.username} avatarUrl={comment.author.avatarUrl} size={32} />
        <Text style={{ color: colors.text }} className="shrink font-semibold">
          @{comment.author.username}
        </Text>
        <Text style={{ color: colors.textMuted }}>
          {formatRelativeTime(comment.createdAt)}
          {comment.isEdited ? ' · edited' : ''}
        </Text>
      </Pressable>
      {editing ? (
        <CommentComposer
          quoteId={quoteId}
          editing={comment}
          onDone={() => { contextDraft.clear(); setEditing(false); }}
          onCancel={() => { contextDraft.clear(); setEditing(false); }}
        />
      ) : (
        <Text
          selectable
          className="mt-2 text-base leading-6"
          style={{ color: comment.isDeleted ? colors.textMuted : colors.text }}
        >
          {comment.isDeleted ? 'Comment deleted' : comment.text}
        </Text>
      )}
      <View className="flex-row flex-wrap gap-4">
        {!isReply && !comment.isDeleted ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => { contextDraft.clear(); setReplying((value) => !value); }}
            className="min-h-11 min-w-11 min-h-11 justify-center"
          >
            <Text style={{ color: colors.text }}>Reply</Text>
          </Pressable>
        ) : null}
        {!isReply ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            onPress={() => { contextDraft.clear(); setExpanded((value) => !value); }}
            className="min-h-11 min-w-11 min-h-11 justify-center"
          >
            <Text style={{ color: colors.text }}>
              {expanded ? 'Hide replies' : 'Replies (' + comment.repliesCount + ')'}
            </Text>
          </Pressable>
        ) : null}
        {own && !comment.isDeleted ? (
          <>
            <Pressable
              accessibilityRole="button"
              onPress={() => { contextDraft.clear(); setEditing((value) => !value); }}
              className="min-h-11 min-w-11 min-h-11 justify-center"
            >
              <Text style={{ color: colors.text }}>Edit</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                mutation.reset();
                setDeleting(true);
              }}
              className="min-h-11 min-w-11 min-h-11 justify-center"
            >
              <Text style={{ color: colors.danger }}>Delete</Text>
            </Pressable>
          </>
        ) : null}
      </View>
      {replying && !comment.isDeleted ? (
        <CommentComposer
          quoteId={quoteId}
          parentId={comment._id}
          onCancel={() => { contextDraft.clear(); setReplying(false); }}
          onDone={() => {
            contextDraft.clear();
            setReplying(false);
            setExpanded(true);
          }}
        />
      ) : null}
      {expanded && !isReply ? <CommentReplies quoteId={quoteId} parentId={comment._id} /> : null}
      <ConfirmDialog
        visible={deleting}
        title="Delete comment?"
        message="Your comment text will be removed. Replies will remain available."
        confirmLabel="Delete"
        destructive
        loading={mutation.isPending}
        errorMessage={mutation.error?.message}
        onCancel={() => setDeleting(false)}
        onConfirm={() =>
          mutation.mutate({ kind: 'delete', id: comment._id }, { onSuccess: () => setDeleting(false) })
        }
      />
    </View>
  );
}

function CommentReplies({ quoteId, parentId }: { quoteId: string; parentId: string }) {
  const query = useComments(quoteId, true, parentId);
  const { colors } = useThemeColors('app');
  return (
    <View className="ml-4 border-l border-neutral-200 dark:border-neutral-800">
      {query.comments.map((comment) => (
        <CommentItem key={comment._id} quoteId={quoteId} comment={comment} isReply />
      ))}
      {query.isPending || query.isFetchingNextPage ? (
        <CommentSkeleton count={query.comments.length ? 1 : 2} />
      ) : null}
      {query.error ? (
        <View className="p-4">
          <Text accessibilityRole="alert" style={{ color: colors.danger }}>
            {query.error.message}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch())}
            className="min-h-11 min-w-11 min-h-11 justify-center"
          >
            <Text style={{ color: colors.text }}>Retry replies</Text>
          </Pressable>
        </View>
      ) : null}
      {!query.isPending && !query.error && !query.comments.length ? (
        <Text className="p-4" style={{ color: colors.textMuted }}>
          No replies yet.
        </Text>
      ) : null}
      {query.hasNextPage && !query.isFetching ? (
        <Pressable
          accessibilityRole="button"
          className="min-h-11 min-w-11 min-h-11 justify-center px-4"
          onPress={() => void query.fetchNextPage()}
        >
          <Text style={{ color: colors.text }}>More replies</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
