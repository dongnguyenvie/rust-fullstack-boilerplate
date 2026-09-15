import { useTranslation } from 'react-i18next';
import { Screen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useSession } from '@/features/session';

// Placeholder until the onboarding ticket; members in status ONBOARDING land here.
export default function OnboardingScreen() {
  const { t } = useTranslation();
  const { signOut } = useSession();
  return (
    <Screen title={t('auth.onboarding.title')}>
      <Text className="text-muted-foreground">{t('auth.onboarding.body')}</Text>
      <Button variant="outline" onPress={signOut}>
        <Text>{t('auth.consent.signOut')}</Text>
      </Button>
    </Screen>
  );
}
