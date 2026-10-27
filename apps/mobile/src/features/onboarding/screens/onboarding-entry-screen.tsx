import { Redirect } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { MemberStatus } from '@repo/core';
import { stepRoute } from '../steps';
import { syncMemberStatus } from '../member-status';
import { useOnboardingState } from '../hooks/use-onboarding-state';
import { useThemeColors } from '@/shared/theme/use-theme-colors';
import { LoadError } from '@/shared/components/load-error';

/** Entry of the group: resumes at `me.onboarding.nextStep` (PRO-2, PRO-101). */
export function OnboardingEntryScreen() {
  const colors = useThemeColors();
  const { loading, error, reload, me, nextStep } = useOnboardingState();

  // Finished elsewhere (another device, the web): the snapshot moves the member to the tabs.
  useEffect(() => {
    if (me) void syncMemberStatus(me);
  }, [me?.status]);

  if (me && me.status === MemberStatus.ONBOARDING) return <Redirect href={stepRoute(nextStep)} />;
  return (
    <View className="flex-1 items-center justify-center gap-4 bg-background px-8">
      {error && !loading ? (
        <>
          <LoadError error={error} ns="onboarding" onRetry={reload} />
        </>
      ) : (
        <ActivityIndicator color={colors.primary} />
      )}
    </View>
  );
}
