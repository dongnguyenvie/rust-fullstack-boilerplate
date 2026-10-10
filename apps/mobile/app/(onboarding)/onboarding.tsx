import { Redirect } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { MemberStatus } from '@repo/core';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { stepRoute, syncMemberStatus, useOnboardingState } from '@/features/onboarding';
import { errorMessage } from '@/lib/graphql';
import { useThemeColors } from '@/lib/theme';

/** Entry of the group: resumes at `me.onboarding.nextStep` (PRO-2, PRO-101). */
export default function OnboardingEntry() {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const { loading, error, retry, me, nextStep } = useOnboardingState();

  // Finished elsewhere (another device, the web): the snapshot moves the member to the tabs.
  useEffect(() => {
    if (me) void syncMemberStatus(me);
  }, [me?.status]);

  if (me && me.status === MemberStatus.ONBOARDING) return <Redirect href={stepRoute(nextStep)} />;
  return (
    <View className="flex-1 items-center justify-center gap-4 bg-background px-8">
      {error && !loading ? (
        <>
          <Text className="text-center text-muted-foreground">{errorMessage(t, 'onboarding', error)}</Text>
          <Button variant="outline" onPress={retry}>
            <Text>{t('common.retry')}</Text>
          </Button>
        </>
      ) : (
        <ActivityIndicator color={colors.primary} />
      )}
    </View>
  );
}
