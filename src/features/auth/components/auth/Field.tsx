import { forwardRef, useId, useImperativeHandle, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Platform, View, type TextInputProps } from 'react-native';
import { Text, TextInput } from '../../../../shared/components/Typography';
import { useThemeColors, type ThemeScope } from '../../../../shared/hooks/useTheme';

export type InputHandle = { focus: () => void };
type Props = Pick<TextInputProps, 'autoCapitalize' | 'autoCorrect' | 'autoComplete' | 'textContentType' |
  'keyboardType' | 'secureTextEntry' | 'returnKeyType' | 'onSubmitEditing' | 'multiline' | 'maxLength' | 'editable'> & {
  label: string; value: string; onChangeText: (text: string) => void;
  onFocus?: () => void; onBlur?: () => void; error?: string; hint?: string;
  right?: ReactNode; counter?: string; scope?: ThemeScope;
};

export const Field = forwardRef<InputHandle, Props>(function Field({ label, error, hint, right, counter,
  scope = 'auth', onFocus, onBlur, multiline = false, ...input }, ref) {
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const errorId = useId();
  const [focused, setFocused] = useState(false);
  const { colors } = useThemeColors(scope);
  useImperativeHandle(ref, () => ({ focus: () => inputRef.current?.focus() }));
  return <View className="w-full gap-2">
    <View className="flex-row flex-wrap items-center justify-between gap-2">
      <Text style={{ color: error ? colors.danger : colors.text }} className="text-sm font-semibold">{label}</Text>
      {counter && <Text style={{ color: colors.textMuted }} className="text-xs">{counter}</Text>}
    </View>
    <View style={{ borderColor: error ? colors.danger : focused ? colors.text : colors.border,
      borderWidth: focused ? 2 : 1, backgroundColor: colors.background, minHeight: multiline ? 96 : 44 }}
      className="flex-row items-center rounded-lg px-3">
      <TextInput {...input} ref={inputRef} multiline={multiline} accessibilityLabel={label}
        {...(Platform.OS === 'web' ? { 'aria-invalid': Boolean(error), 'aria-describedby': error ? errorId : undefined } : {})}
        accessibilityHint={error ?? hint} onFocus={() => { setFocused(true); onFocus?.(); }}
        onBlur={() => { setFocused(false); onBlur?.(); }}
        textAlignVertical={multiline ? 'top' : 'center'} placeholderTextColor={colors.textMuted}
        style={{ color: colors.text, minWidth: 0, flex: 1, minHeight: multiline ? 96 : 44,
          paddingVertical: 8, paddingHorizontal: 0, fontSize: 15, lineHeight: 24, includeFontPadding: false }} />
      {right && <View className="ml-3 items-center justify-center">{right}</View>}
    </View>
    {error ? <Text nativeID={errorId} accessibilityRole="alert" style={{ color: colors.danger }} className="text-xs">{error}</Text> :
      hint ? <Text style={{ color: colors.textMuted }} className="text-xs">{hint}</Text> : null}
  </View>;
});
