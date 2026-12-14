import { CheckCircle2, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Text } from './Typography';

import { useThemeColors } from '../hooks/useTheme';
import { BottomSheet } from './BottomSheet';

export const REPORT_REASONS = [
  'Spam',
  'Harassment or bullying',
  'Hate speech',
  'Misinformation',
  'Other',
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

export type ReportTarget = {
  targetType: 'quote' | 'user';
  targetId: string;
  label: string;
};

type ReportSheetProps = {
  target: ReportTarget | null;
  onClose: () => void;
  onSubmit: (reason?: ReportReason) => Promise<void>;
};

/**
 * Shared safety reporting sheet for both quotes and user profiles.
 */
export function ReportSheet({ target, onClose, onSubmit }: ReportSheetProps) {
  const { colors } = useThemeColors('app');
  const [selectedReason, setSelectedReason] = useState<ReportReason | undefined>();
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | undefined>();

  useEffect(() => {
    setSelectedReason(undefined);
    setPending(false);
    setSubmitted(false);
    setErrorMessage(undefined);
  }, [target?.targetType, target?.targetId]);

  const handleSubmit = async () => {
    if (!target || pending) return;
    setPending(true);
    setErrorMessage(undefined);
    try {
      await onSubmit(selectedReason);
      setSubmitted(true);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Could not submit report. Please try again.');
    } finally {
      setPending(false);
    }
  };

  const title = target?.targetType === 'quote' ? 'Report quote' : `Report ${target?.label ?? 'user'}`;

  return (
    <BottomSheet visible={target !== null} onClose={onClose} accessibilityLabel={title}>
      {target ? (
        <View className="px-4 pb-4">
          <View className="min-h-12 flex-row items-center justify-between border-b border-neutral-200 dark:border-neutral-800">
            <Text accessibilityRole="header" style={{ color: colors.text }} className="text-[17px] font-bold">
              {submitted ? 'Report submitted' : title}
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close report sheet"
              className="min-h-11 min-w-11 h-11 w-11 items-center justify-center"
            >
              <X size={20} color={colors.textMuted} />
            </Pressable>
          </View>

          {submitted ? (
            <View className="items-center py-6">
              <CheckCircle2 size={36} color={colors.text} />
              <Text style={{ color: colors.text }} className="mt-3 text-center text-[16px] font-semibold">
                Thanks for letting us know
              </Text>
              <Text style={{ color: colors.textMuted }} className="mt-2 text-center text-[14px] leading-5">
                We received your report about {target.label} and will review it shortly.
              </Text>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Done"
                style={{ backgroundColor: colors.buttonBg }}
                className="min-h-11 min-w-11 mt-6 h-12 w-full items-center justify-center rounded-full active:opacity-80"
              >
                <Text style={{ color: colors.buttonText }} className="text-[15px] font-bold">
                  Done
                </Text>
              </Pressable>
            </View>
          ) : (
            <View className="pt-4">
              <Text style={{ color: colors.textMuted }} className="text-[14px] leading-5">
                Select a reason for reporting {target.label}.
              </Text>
              <View className="mt-3" accessibilityRole="radiogroup" accessibilityLabel="Report reason">
                {REPORT_REASONS.map((reason) => {
                  const selected = selectedReason === reason;
                  return (
                    <Pressable
                      key={reason}
                      onPress={() => setSelectedReason(selected ? undefined : reason)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      className="min-h-11 min-w-11 min-h-11 flex-row items-center gap-3"
                    >
                      <View
                        className={`h-5 w-5 items-center justify-center rounded-full border ${
                          selected
                            ? 'border-neutral-900 dark:border-neutral-100'
                            : 'border-neutral-400 dark:border-neutral-600'
                        }`}
                      >
                        {selected ? <View className="h-2.5 w-2.5 rounded-full bg-neutral-900 dark:bg-neutral-100" /> : null}
                      </View>
                      <Text style={{ color: colors.text }} className="text-[14px]">
                        {reason}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {errorMessage ? (
                <Text accessibilityRole="alert" style={{ color: colors.danger }} className="mt-3 text-[13px] leading-5">
                  {errorMessage}
                </Text>
              ) : null}

              <Pressable
                disabled={pending}
                onPress={() => void handleSubmit()}
                accessibilityRole="button"
                accessibilityLabel="Submit report"
                accessibilityState={{ disabled: pending, busy: pending }}
                style={{ backgroundColor: colors.buttonBg }}
                className="min-h-11 min-w-11 mt-6 h-12 flex-row items-center justify-center gap-2 rounded-full active:opacity-80 disabled:opacity-60"
              >
                {pending ? <ActivityIndicator size="small" color={colors.buttonText} /> : null}
                <Text style={{ color: colors.buttonText }} className="text-[15px] font-bold">
                  {pending ? 'Submitting…' : 'Submit report'}
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      ) : null}
    </BottomSheet>
  );
}
