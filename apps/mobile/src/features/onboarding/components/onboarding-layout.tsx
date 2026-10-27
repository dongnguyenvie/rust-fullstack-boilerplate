import { ArrowLeft } from 'lucide-react-native';
import { useEffect, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardView } from '@/shared/components/keyboard-view';
import { Button } from '@/shared/ui/button';
import { GradientFill } from '@/shared/ui/gradient';
import { useThemeColors } from '@/shared/theme/use-theme-colors';
import { Text } from '@/shared/ui/text';
import { AnalyticsEvent, track } from '@/core/observability';
import { ONBOARDING_STEPS, stepIndex, type ProfileStep } from '../steps';
import { COLORS } from '@/shared/theme/colors';

type Props = {
  step: ProfileStep;
  title: string;
  subtitle?: string;
  onBack?: () => void;
  /** Primary button at the bottom. */
  action: { label: string; onPress: () => void; disabled?: boolean; loading?: boolean };
  /** Shown under the content, above the button. */
  error?: string | null;
  /** Extra controls under the primary button (e.g. sign out on the first step). */
  footer?: ReactNode;
  children: ReactNode;
};

/** Progress bar, back arrow, title, content and the continue button shared by every step. */
export function OnboardingLayout({ step, title, subtitle, onBack, action, error, footer, children }: Props) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const progress = (stepIndex(step) + 1) / ONBOARDING_STEPS.length;

  useEffect(() => {
    track(AnalyticsEvent.ONBOARDING_STEP_VIEWED, { step });
  }, [step]);
  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardView>
        <View className="gap-3 px-6 pt-2">
          <View
            className="h-1.5 overflow-hidden rounded-full bg-muted"
            aria-label={t('onboarding.progress', {
              step: stepIndex(step) + 1,
              total: ONBOARDING_STEPS.length,
            })}
          >
            <View className="h-full overflow-hidden rounded-full" style={{ width: `${progress * 100}%` }}>
              <GradientFill />
            </View>
          </View>
          <View className="h-10 justify-center">
            {onBack ? (
              <Pressable className="size-10 justify-center" onPress={onBack} aria-label={t('common.back')}>
                <ArrowLeft size={24} color={colors.ink} />
              </Pressable>
            ) : null}
          </View>
        </View>
        <ScrollView
          className="flex-1"
          contentContainerClassName="gap-6 px-6 pb-6"
          keyboardShouldPersistTaps="handled"
        >
          <View className="gap-2">
            <Text className="font-display text-3xl">{title}</Text>
            {subtitle ? <Text className="text-muted-foreground">{subtitle}</Text> : null}
          </View>
          {children}
        </ScrollView>
        <View className="gap-2 px-6 pb-6 pt-2">
          {error ? <Text className="text-pass">{error}</Text> : null}
          <Button
            variant="primary"
            size="lg"
            disabled={action.disabled || action.loading}
            onPress={action.onPress}
          >
            {action.loading ? <ActivityIndicator color={COLORS.white} /> : null}
            <Text>{action.label}</Text>
          </Button>
          {footer}
        </View>
      </KeyboardView>
    </SafeAreaView>
  );
}
