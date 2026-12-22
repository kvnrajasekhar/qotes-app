import { formFeedback } from '../../../shared/lib/formFeedback';
import { showGlobalNotice } from '../../../shared/stores/global-error-toast.store';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Text, TextInput } from '../../../shared/components/Typography';
import { useRouter, type Href } from 'expo-router';
import { buildLoginRoute, useAuth } from '../../auth';
import { commentIntent, type CommentIntent, type CommentItem } from '../../../core/api/v1/comments.contract';
import { useThemeColors } from '../../../shared/hooks/useTheme';
import { useCommentMutation } from '../hooks/useComments';
import { useCurrentIdentity } from '../../profile/public';
import { useSessionTextDraft } from '../../../shared/hooks/useSessionTextDraft';

type Props = {
  quoteId: string;
  parentId?: string;
  editing?: CommentItem;
  onDone?: () => void;
  onCancel?: () => void;
};
export function CommentComposer({ quoteId, parentId, editing, onDone, onCancel }: Props) {
  const { token } = useAuth();
  const { identity } = useCurrentIdentity();
  const router = useRouter();
  const { colors } = useThemeColors('app');
  const [text, setText] = useState(editing?.text ?? '');
  const attempt = useRef<CommentIntent | null>(null);
  const mutation = useCommentMutation(quoteId);
  const feedback = mutation.error ? formFeedback(mutation.error, ['text'] as const) : undefined;
  const trimmed = text.trim();
  const disabled = !trimmed || text.length > 2000 || mutation.isPending;
  const draft = useSessionTextDraft(identity?.userId,
    `comment-${quoteId}-${editing ? 'edit-' + editing._id : parentId ? 'reply-' + parentId : 'new'}`,
    Boolean(token), text !== (editing?.text ?? ''), {
      text,
      // A terminal response can arrive before the pending mutation renders again.
      get intentKey() { return attempt.current?.key ?? ''; },
      get intentText() { return attempt.current?.text ?? ''; },
    }, (fields) => {
      setText(fields.text);
      attempt.current = fields.intentKey && fields.intentText === fields.text.trim()
        ? { text: fields.intentText, key: fields.intentKey } : null;
    });
  const submit = async () => {
    if (disabled) return;
    attempt.current = commentIntent(attempt.current, trimmed);
    try {
      if (editing)
        await mutation.mutateAsync({
          kind: 'edit',
          id: editing._id,
          text: trimmed,
        });
      else
        await mutation.mutateAsync({
          kind: 'create',
          text: trimmed,
          key: attempt.current.key,
          parentId,
        });
      showGlobalNotice(editing ? 'Comment updated.' : parentId ? 'Reply posted.' : 'Comment posted. Keep the conversation going.');
      draft.clear();
      setText('');
      attempt.current = null;
      onDone?.();
    } catch {
      /* The mutation error is displayed below and the draft/key remain available for retry. */
    }
  };
  if (!token)
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Sign in to comment"
        className="min-h-11 min-w-11 min-h-11 justify-center px-4 py-3"
        onPress={() => router.push(buildLoginRoute('/quote/' + quoteId) as Href)}
      >
        <Text style={{ color: colors.text }} className="font-semibold underline">
          Sign in to comment
        </Text>
      </Pressable>
    );
  return (
    <View className="gap-2 px-4 py-3" style={{ backgroundColor: colors.background }}>
      <TextInput
        accessibilityLabel={editing ? 'Edit comment' : parentId ? 'Write a reply' : 'Write a comment'}
        placeholder={parentId ? 'Write a reply…' : 'Write a comment…'}
        placeholderTextColor={colors.textMuted}
        value={text}
        onChangeText={(value) => { setText(value); mutation.reset(); }}
        accessibilityHint={feedback?.errors.text}
        multiline
        maxLength={2000}
        editable={!mutation.isPending}
        style={{
          color: colors.text,
          borderColor: colors.border,
          minHeight: 48,
          maxHeight: 144,
          textAlignVertical: 'top',
        }}
        className="rounded-lg border px-3 py-3 text-base"
      />
      {(feedback?.errors.text || feedback?.message || text.length > 2000) ? (
        <Text accessibilityRole="alert" style={{ color: colors.danger }}>
          {feedback?.errors.text ?? feedback?.message ?? 'Use 2000 characters or fewer.'}
        </Text>
      ) : null}
      <View className="flex-row items-center justify-end gap-4">
        <Text style={{ color: colors.textMuted }}>{text.length}/2000</Text>
        {onCancel ? (
          <Pressable
            accessibilityRole="button"
            disabled={mutation.isPending}
            onPress={() => { if (draft.clear()) onCancel(); }}
            className="min-h-11 min-w-11 min-h-11 justify-center px-2"
          >
            <Text style={{ color: colors.text }}>Cancel</Text>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled, busy: mutation.isPending }}
          disabled={disabled}
          onPress={() => void submit()}
          style={{
            backgroundColor: colors.buttonBg,
            opacity: disabled ? 0.5 : 1,
          }}
          className="min-h-11 min-w-11 min-h-11 min-w-24 flex-row items-center justify-center gap-2 rounded-full px-4"
        >
          {mutation.isPending ? <ActivityIndicator color={colors.buttonText} /> : null}
          <Text style={{ color: colors.buttonText }} className="font-semibold">
            {editing ? 'Save' : parentId ? 'Reply' : 'Post'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
