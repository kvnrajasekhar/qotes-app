import { formFeedback } from '../../../shared/lib/formFeedback';
import { validateTag } from '../lib/tagValidation';
import { OfflineNotice, PendingWriteNotice, RequestState } from '../../../shared/components/RequestState';
import { useDiscardChanges } from '../../../shared/hooks/useDiscardChanges';
import { useCreateDraft } from '../hooks/useCreateDraft';
import { useSessionTextDraft } from '../../../shared/hooks/useSessionTextDraft';
import { ComposeSkeleton } from '../components/ComposeSkeleton';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { Text, TextInput } from '../../../shared/components/Typography';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useThemeColors } from '../../../shared/hooks/useTheme';
import { fonts } from '../../../shared/tokens/typography';
import { UserAvatar } from '../../profile/public';
import { useCurrentIdentity } from '../../profile/public';
import { useQuote } from '../../feed';
import { CategoryChips } from '../components/CategoryChips';
import { TagInput } from '../components/TagInput';
import { TextBudgetCounter } from '../components/TextBudgetCounter';
import { useCreateQuote } from '../hooks/useCreateQuote';
import { useUpdateQuote } from '../hooks/useUpdateQuote';
import { AUTHOR_MAX_LENGTH, COMPOSE_CATEGORIES, quoteValidity } from '../types/compose.types';

type ComposeModalScreenProps = {
  mode?: 'create' | 'edit';
  quoteId?: string;
  /** Dismiss the modal (cancel, or after a successful post). */
  onDone: () => void;
};

/** V10: distraction-free, text-only quote composer. */
export function ComposeModalScreen({ mode = 'create', quoteId, onDone }: ComposeModalScreenProps) {
  const isEditing = mode === 'edit';
  const insets = useSafeAreaInsets();
  const { colors } = useThemeColors('app');
  const { identity } = useCurrentIdentity();
  const editQuoteQuery = useQuote(isEditing ? quoteId : null);
  const editQuote = editQuoteQuery.data;
  const create = useCreateQuote();
  const update = useUpdateQuote();

  const [text, setText] = useState('');
  const [author, setAuthor] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState('');
  const [serverErrors, setServerErrors] = useState<Partial<Record<'text' | 'author' | 'category' | 'tags', string>>>({});
  const [formError, setFormError] = useState<string>();
  const authorRef = useRef<ComponentRef<typeof TextInput>>(null);
  const tagsRef = useRef<ComponentRef<typeof TextInput>>(null);
  const pendingFocus = useRef<'text' | 'author' | 'tags' | null>(null);
  const clearError = (field: 'text' | 'author' | 'category' | 'tags') => { setServerErrors((value) => ({ ...value, [field]: undefined })); setFormError(undefined); };
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const prefilledQuoteId = useRef<string | null>(null);

  useEffect(() => {
    if (!isEditing || !editQuote || prefilledQuoteId.current === editQuote._id) return;
    setText(editQuote.text);
    setAuthor(editQuote.author === 'Anonymous' ? '' : editQuote.author);
    setCategory(editQuote.category || null);
    setTags(editQuote.tags.map((tag) => tag.replace(/^#/, '')));
    prefilledQuoteId.current = editQuote._id;
  }, [editQuote, isEditing]);

  useEffect(() => {
    if (isEditing && !editQuote) return;
    const id = setTimeout(() => inputRef.current?.focus(), 250); // after the modal finishes presenting
    return () => clearTimeout(id);
  }, [isEditing, Boolean(editQuote)]);

  const originalTags = editQuote?.tags.map((tag) => tag.replace(/^#/, '')) ?? [];
  const hasChanges = isEditing
    ? Boolean(
        editQuote &&
        (text.trim() !== editQuote.text ||
          (author.trim() || 'Anonymous') !== editQuote.author ||
          (category ?? '') !== editQuote.category ||
          tags.join('\u0000') !== originalTags.join('\u0000') || Boolean(tagDraft)),
      )
    : text.trim().length > 0 || author.trim().length > 0 || tags.length > 0 || Boolean(tagDraft) || category !== null;
  const isSubmitting = isEditing ? update.isPending : create.isPending;
  useEffect(() => {
    if (isSubmitting || !pendingFocus.current) return;
    const field = pendingFocus.current; pendingFocus.current = null;
    (field === 'text' ? inputRef : field === 'author' ? authorRef : tagsRef).current?.focus();
  }, [serverErrors, isSubmitting]);
  const canPost =
    quoteValidity(text) === 'valid' && !validateTag(tagDraft, tags).error && !isSubmitting && (!isEditing || Boolean(editQuote && hasChanges));

  const editStatus = isEditing && !editQuote ? <RequestState pending={editQuoteQuery.isPending} fetching={editQuoteQuery.isFetching}
    error={quoteId ? editQuoteQuery.error : { status: 404 }} queryKey={editQuoteQuery.queryKey} onRetry={editQuoteQuery.refetch}>
    <ComposeSkeleton />
  </RequestState> : null;

  const draft = useCreateDraft(identity?.userId, !isEditing, { text, author, category, tags, tagDraft }, (draft) => {
    setText(draft.text); setAuthor(draft.author); setCategory(draft.category); setTags(draft.tags); setTagDraft(draft.tagDraft ?? '');
  });
  const editDraft = useSessionTextDraft(identity?.userId, `quote-edit-${quoteId}`,
    isEditing && Boolean(editQuote && prefilledQuoteId.current === editQuote._id), hasChanges,
    { text, author, category: category ?? '', tags: JSON.stringify(tags), tagDraft }, (fields) => {
      try {
        const savedTags: unknown = JSON.parse(fields.tags);
        if (!Array.isArray(savedTags) || !savedTags.every((tag: unknown) => typeof tag === 'string')) return;
        setText(fields.text); setAuthor(fields.author); setCategory(fields.category || null); setTags(savedTags); setTagDraft(fields.tagDraft);
      } catch { /* Invalid stored tags cannot replace current form values. */ }
    }, { tagDraft: '' });
  const discard = useDiscardChanges(hasChanges, isSubmitting, isEditing ? editDraft.clear : draft.clear, isEditing ? undefined : draft.save);
  const done = () => { if (isEditing) editDraft.clear(); else draft.clear(); discard.finish(onDone); };
  const cancel = () => discard.cancel(onDone);

  const submit = () => {
    if (!canPost) return;
    const pendingTag = validateTag(tagDraft, tags).tag;
    const submittedTags = pendingTag ? [...tags, pendingTag] : tags;
    setTags(submittedTags); setTagDraft(''); setServerErrors({}); setFormError(undefined);
    const input = { text, author, category, tags: submittedTags };
    const failure = (error: { message: string; fieldErrors?: readonly { field: string; message: string }[] }) => {
      const feedback = formFeedback(error, ['text', 'author', 'category', 'tags'] as const, { hashtags: 'tags' });
      setServerErrors(feedback.errors); setFormError(feedback.message);
      pendingFocus.current = feedback.errors.text ? 'text' : feedback.errors.author ? 'author' : feedback.errors.tags ? 'tags' : null;
    };
    if (isEditing && editQuote) {
      update.mutate({ quoteId: editQuote._id, input }, { onSuccess: done, onError: failure });
    } else {
      create.mutate(input, { onSuccess: done, onError: failure });
    }
  };

  return (
    <View className="flex-1 bg-page dark:bg-page-dark">
      {discard.dialog}
      {/* Header */}
      <View
        style={{ paddingTop: Platform.OS === 'ios' ? 12 : insets.top }}
        className="border-b border-hairline bg-page dark:border-hairline-dark dark:bg-page-dark"
      >
        <View className="h-14 w-full max-w-[640px] flex-row items-center justify-between self-center px-4">
          <Pressable onPress={cancel} hitSlop={8} accessibilityRole="button" className="min-h-11 min-w-11 active:opacity-60">
            <Text className="text-[16px] text-primary dark:text-primary-dark">Cancel</Text>
          </Pressable>
          <Text
            accessibilityRole="header"
            className="text-[17px] font-bold text-primary dark:text-primary-dark"
          >
            {isEditing ? 'Edit Quote' : 'New Quote'}
          </Text>
          <Pressable
            onPress={submit}
            disabled={!canPost}
            accessibilityRole="button"
            accessibilityLabel={isEditing ? 'Save quote changes' : 'Post quote'}
            accessibilityState={{ disabled: !canPost, busy: isSubmitting }}
            style={{ opacity: canPost ? 1 : 0.35 }}
            className="min-h-11 min-w-11 h-9 items-center justify-center rounded-full bg-action px-6 active:opacity-80 dark:bg-white"
          >
            <Text className="text-[14px] font-bold text-white dark:text-black">
              {isSubmitting ? (isEditing ? 'Saving…' : 'Posting…') : isEditing ? 'Save' : 'Post'}
            </Text>
          </Pressable>
        </View>
      </View>

      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          contentContainerStyle={{ alignItems: 'center', paddingBottom: 24 }}
        >
          {editStatus ?? (
            <View className="w-full max-w-[640px] gap-6 px-6 pt-4">
              <OfflineNotice message="You're offline. Keep editing here; reconnect to post or save changes. Nothing is queued." />
              {/* Identity */}
              <View className="flex-row items-center gap-3">
                <UserAvatar username={identity?.username ?? 'you'} size={36} />
                <Text className="text-[14px] font-semibold text-primary dark:text-primary-dark">
                  @{identity?.username ?? 'you'}
                </Text>
              </View>

              {/* Quote body */}
              <TextInput
                editable={!isSubmitting}
                ref={inputRef}
                value={text}
                onChangeText={(value) => { setText(value); clearError('text'); }}
                accessibilityHint={serverErrors.text}
                multiline
                maxFontSizeMultiplier={1.6}
                scrollEnabled={false}
                textAlignVertical="top"
                placeholder={isEditing ? 'Edit quote text...' : 'Write a quote worth keeping...'}
                placeholderTextColor={colors.textMuted}
                selectionColor={colors.text}
                autoCapitalize="sentences"
                accessibilityLabel="Quote text"
                style={{
                  fontFamily: fonts.serif,
                  color: colors.text,
                  fontSize: 20,
                  lineHeight: 32,
                  minHeight: 150,
                }}
              />

              {serverErrors.text && <Text accessibilityRole="alert" style={{ color: colors.danger }}>{serverErrors.text}</Text>}
              {/* Author */}
              <View className="gap-2">
                <Text className="text-[13px] font-semibold text-primary dark:text-primary-dark">
                  Author
                </Text>
                <TextInput
                  value={author}
                  editable={!isSubmitting}
                  ref={authorRef}
                  onChangeText={(value) => { setAuthor(value); clearError('author'); }}
                  accessibilityHint={serverErrors.author}
                  placeholder="Anonymous"
                  placeholderTextColor={colors.textMuted}
                  maxLength={AUTHOR_MAX_LENGTH}
                  autoCapitalize="words"
                  returnKeyType="next"
                  accessibilityLabel="Author"
                  style={{
                    color: colors.text,
                    borderColor: colors.border,
                    backgroundColor: colors.background,
                  }}
                  className="h-[50px] rounded-2xl border px-4 text-[15px]"
                />
              </View>

              {serverErrors.author && <Text accessibilityRole="alert" style={{ color: colors.danger }}>{serverErrors.author}</Text>}
              {/* Category */}
              <View className="gap-2">
                <Text className="text-[13px] font-semibold text-primary dark:text-primary-dark">
                  Category
                </Text>
                <CategoryChips disabled={isSubmitting} value={category} onChange={(value) => { setCategory(value); clearError('category'); }} />
                {isEditing && category && !COMPOSE_CATEGORIES.some((item) => item === category) ? (
                  <View className="flex-row items-center justify-between">
                    <Text className="text-[13px] text-secondary dark:text-secondary-dark">
                      Current category: {category}
                    </Text>
                    <Pressable
                      disabled={isSubmitting}
                      onPress={() => { setCategory(null); clearError('category'); }}
                      accessibilityRole="button"
                      accessibilityLabel={`Clear category ${category}`}
                      className="min-h-11 min-w-11 min-h-11 justify-center px-3"
                    >
                      <Text className="text-[13px] font-semibold text-neutral-800 underline dark:text-neutral-200">
                        Clear
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>

              {serverErrors.category && <Text accessibilityRole="alert" style={{ color: colors.danger }}>{serverErrors.category}</Text>}
              {/* Tags */}
              <TagInput disabled={isSubmitting} tags={tags} onChange={(value) => { setTags(value); clearError('tags'); }} draft={tagDraft} onDraftChange={(value) => { setTagDraft(value); clearError('tags'); }} error={serverErrors.tags} inputRef={tagsRef} />

            <PendingWriteNotice pending={isSubmitting} />
              {formError ? (
                <Text accessibilityRole="alert" style={{ color: colors.danger }} className="text-[14px]">
                  {formError}
                </Text>
              ) : null}
            </View>
          )}
        </ScrollView>

        {/* Rides above the keyboard */}
        <View style={{ paddingBottom: insets.bottom }} className="bg-neutral-100 dark:bg-neutral-900">
          <TextBudgetCounter text={text} />
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
