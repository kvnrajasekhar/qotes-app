import { formFeedback } from '../../../shared/lib/formFeedback';
import { OfflineNotice, PendingWriteNotice, RequestState } from '../../../shared/components/RequestState';
import { useDiscardChanges } from '../../../shared/hooks/useDiscardChanges';
import { useSessionTextDraft } from '../../../shared/hooks/useSessionTextDraft';
import { ComposeSkeleton } from '../components/ComposeSkeleton';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View, type TextInputInstance } from 'react-native';
import { Text, TextInput } from '../../../shared/components/Typography';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useThemeColors } from '../../../shared/hooks/useTheme';
import { EmbeddedQuote } from '../../feed/public';
import { useQuote } from '../../feed/public';
import { useCurrentIdentity } from '../../profile/public';
import { useRequote } from '../hooks/useRequote';
import { REQUOTE_COMMENTARY_MAX } from '../types/compose.types';

type RequoteWithThoughtsModalProps = {
  /** Id of the quote being requoted. */
  id: string | undefined;
  onDone: () => void;
};

/** Commentary input on top, read-only citation of the root quote below. */
export function RequoteWithThoughtsModal({ id, onDone }: RequoteWithThoughtsModalProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useThemeColors('app');
  const query = useQuote(id);
  const { data: root, refetch } = query;
  const { identity } = useCurrentIdentity();
  const requote = useRequote();
  const feedback = requote.error ? formFeedback(requote.error, ['text'] as const, { commentary: 'text' }) : undefined;
  const [text, setText] = useState('');
  const inputRef = useRef<TextInputInstance>(null);

  useEffect(() => {
    const t = setTimeout(() => inputRef.current?.focus(), 250);
    return () => clearTimeout(t);
  }, [root?._id]);

  const length = text.length;
  const over = length > REQUOTE_COMMENTARY_MAX;
  const already = root?.viewerRequoted === true;
  const canPost = Boolean(root && text.trim().length > 0 && !over && !requote.isPending && !already);

  const draft = useSessionTextDraft(identity?.userId, `requote-${id}`, Boolean(root), text.length > 0,
    { text }, (fields) => setText(fields.text));
  const discard = useDiscardChanges(text.length > 0, requote.isPending, draft.clear);
  const post = () => {
    if (!canPost || !root) return;
    requote.mutate({ parent: root, commentary: text }, { onSuccess: () => { draft.clear(); discard.finish(onDone); } });
  };

  const topBar = (
    <View
      style={{ paddingTop: Platform.OS === 'ios' ? 12 : insets.top }}
      className="border-b border-hairline bg-page dark:border-hairline-dark dark:bg-page-dark"
    >
      <View className="h-14 w-full max-w-[640px] flex-row items-center justify-between self-center px-4">
        <Pressable onPress={() => discard.cancel(onDone)} hitSlop={8} accessibilityRole="button" className="min-h-11 min-w-11 active:opacity-60">
          <Text className="text-[16px] text-primary dark:text-primary-dark">Cancel</Text>
        </Pressable>
        <Text
          accessibilityRole="header"
          className="text-[17px] font-bold text-primary dark:text-primary-dark"
        >
          Requote
        </Text>
        <Pressable
          onPress={post}
          disabled={!canPost}
          accessibilityRole="button"
          accessibilityLabel="Post requote"
          accessibilityState={{ disabled: !canPost, busy: requote.isPending }}
          style={{ opacity: canPost ? 1 : 0.35 }}
          className="min-h-11 min-w-11 h-9 items-center justify-center rounded-full bg-action px-6 active:opacity-80 dark:bg-white"
        >
          <Text className="text-[14px] font-bold text-white dark:text-black">
            {requote.isPending ? 'Posting…' : 'Requote'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
  if (!root) return <View className="flex-1 bg-page dark:bg-page-dark">
    {topBar}
    <RequestState pending={query.isPending} fetching={query.isFetching} error={id ? query.error : { status: 404 }} queryKey={query.queryKey} onRetry={refetch}>
      <ScrollView><ComposeSkeleton requote /></ScrollView>
    </RequestState>
  </View>;

  return (
    <View className="flex-1 bg-page dark:bg-page-dark">
      {topBar}
      {discard.dialog}
      <OfflineNotice message="You're offline. Keep editing here; reconnect to save or post changes. Nothing is queued." />

      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          contentContainerStyle={{ alignItems: 'center', paddingBottom: insets.bottom + 24 }}
        >
          <View className="w-full max-w-[640px] px-6 pt-6">
            <TextInput
              ref={inputRef}
              editable={!requote.isPending}
              value={text}
              onChangeText={(value) => { setText(value); requote.reset(); }}
              accessibilityHint={feedback?.errors.text}
              multiline
              scrollEnabled={false}
              textAlignVertical="top"
              placeholder="Add your commentary..."
              placeholderTextColor={colors.textMuted}
              selectionColor={colors.text}
              autoCapitalize="sentences"
              accessibilityLabel="Your commentary"
              style={{ color: colors.text, fontSize: 18, lineHeight: 28, minHeight: 120 }}
            />
            {(feedback?.errors.text || over) && <Text accessibilityRole="alert" style={{ color: colors.danger }}>{feedback?.errors.text ?? 'Use ' + REQUOTE_COMMENTARY_MAX + ' characters or fewer.'}</Text>}
            <Text
              accessibilityLabel={`${length} of ${REQUOTE_COMMENTARY_MAX} characters`}
              style={{ color: over ? colors.danger : colors.textMuted, fontVariant: ['tabular-nums'] }}
              className="mb-6 text-right text-[12px] font-medium"
            >
              {length}/{REQUOTE_COMMENTARY_MAX}
            </Text>

            <Text className="mb-2 text-[12px] font-semibold text-muted dark:text-muted-dark">
              Requoting
            </Text>
            <EmbeddedQuote quote={root} />

            {already ? (
              <Text className="mt-4 text-[14px] text-secondary dark:text-secondary-dark">
                You&apos;ve already requoted this quote.
              </Text>
            ) : null}
            <PendingWriteNotice pending={requote.isPending} />
            {feedback?.message ? (
              <Text accessibilityRole="alert" style={{ color: colors.danger }} className="mt-4 text-[14px]">
                {feedback.message}
              </Text>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
