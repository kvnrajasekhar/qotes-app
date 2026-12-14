import { forwardRef, type ComponentRef } from 'react';
import { Text as NativeText, TextInput as NativeTextInput, type TextProps, type TextInputProps } from 'react-native';
import { fonts } from '../tokens/typography';

export const Text = forwardRef<ComponentRef<typeof NativeText>, TextProps>(function Text({ style, ...props }, ref) {
  return <NativeText ref={ref} allowFontScaling maxFontSizeMultiplier={1.3} {...props} style={[{ fontFamily: props.className?.includes("font-display") ? fonts.serif : fonts.sans }, style]} />;
});

export const TextInput = forwardRef<ComponentRef<typeof NativeTextInput>, TextInputProps>(function TextInput({ style, ...props }, ref) {
  return <NativeTextInput ref={ref} allowFontScaling maxFontSizeMultiplier={1.3} {...props} style={[{ fontFamily: fonts.sans }, style]} />;
});
