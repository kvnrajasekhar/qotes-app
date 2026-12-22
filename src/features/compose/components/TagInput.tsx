import { X } from 'lucide-react-native';
import type { ComponentRef, Ref } from 'react';
import { Pressable, View } from 'react-native';
import { Text, TextInput } from '../../../shared/components/Typography';

import { useThemeColors } from '../../../shared/hooks/useTheme';
import { MAX_TAGS, TAG_MAX_LENGTH } from '../types/compose.types';
import { validateTag } from '../lib/tagValidation';

type TagInputProps = {
  /** Stored without "#". */
  tags: string[];
  onChange: (tags: string[]) => void;
  draft: string;
  onDraftChange: (draft: string) => void;
  error?: string;
  inputRef?: Ref<ComponentRef<typeof TextInput>>;
  disabled?: boolean;
};

export function TagInput({ tags, onChange, draft, onDraftChange, error, inputRef, disabled = false }: TagInputProps) {
  const { colors } = useThemeColors('app');
  const full = tags.length >= MAX_TAGS;
  const validation = validateTag(draft, tags);
  const message = error ?? validation.error;

  const commit = (raw: string) => {
    const { tag, error } = validateTag(raw, tags);
    if (error || !tag) { onDraftChange(raw.trim()); return; }
    onDraftChange('');
    onChange([...tags, tag]);
  };

  const onChangeText = (text: string) => {
    // A space or comma finishes the current tag.
    if (/[\s,]$/.test(text)) commit(text.replace(/[\s,]+$/, ''));
    else onDraftChange(text);
  };

  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between">
        <Text className="text-[13px] font-semibold text-primary dark:text-primary-dark">Tags</Text>
        <Text style={{ fontVariant: ['tabular-nums'] }} className="text-[12px] text-muted dark:text-muted-dark">
          {tags.length} / {MAX_TAGS}
        </Text>
      </View>

      {tags.length > 0 ? (
        <View className="flex-row flex-wrap gap-2">
          {tags.map((tag) => (
            <Pressable
              disabled={disabled}
              accessibilityState={{ disabled }}
              key={tag}
              onPress={() => onChange(tags.filter((t) => t !== tag))}
              accessibilityRole="button"
              accessibilityLabel={`Remove tag ${tag}`}
              className="min-h-11 min-w-11 flex-row items-center gap-2 rounded-full bg-neutral-100 py-2 pl-3 pr-3 active:opacity-70 dark:bg-neutral-900"
            >
              <Text className="text-[13px] text-secondary dark:text-secondary-dark">#{tag}</Text>
              <X size={13} color={colors.textMuted} strokeWidth={2.4} />
            </Pressable>
          ))}
        </View>
      ) : null}

      <TextInput
        ref={inputRef}
        value={draft}
        onChangeText={onChangeText}
        onSubmitEditing={() => commit(draft)}
        onBlur={() => draft && commit(draft)}
        editable={!disabled && (!full || Boolean(draft))}
        placeholder={full ? 'Tag limit reached' : 'Add a tag, then press space'}
        placeholderTextColor={colors.textMuted}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="done"
        blurOnSubmit={false}
        accessibilityLabel="Add a tag"
        accessibilityHint={message ?? `Letters and numbers, up to ${TAG_MAX_LENGTH} characters per tag.`}
        style={{ color: colors.text, borderColor: message ? colors.danger : colors.border, backgroundColor: colors.background, opacity: full && !draft ? 0.5 : 1 }}
        className="h-[46px] rounded-2xl border px-4 text-[15px]"
      />
      {message ? <Text accessibilityRole="alert" style={{ color: colors.danger }} className="text-caption">{message}</Text> :
        <Text className="text-caption text-secondary dark:text-secondary-dark">{full ? `Maximum ${MAX_TAGS} tags. Remove a tag to add another.` : 'Letters and numbers only. Press space, comma or Enter to add.'}</Text>}
    </View>
  );
}
