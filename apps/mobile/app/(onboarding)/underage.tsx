import { ShieldAlert } from 'lucide-react-native';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { sessionStore } from '@/features/session';

/**
 * P1.2: `UNDERAGE` deleted the account and revoked its sessions, so there is no way back or
 * forward; leaving only clears the local session.
 */
export default function UnderageScreen() {
  const { t } = useTranslation();
  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-1 items-center justify-center gap-4 px-8">
        <View className="size-20 items-center justify-center rounded-full bg-muted">
          <ShieldAlert size={40} color="#F06795" />
        </View>
        <Text className="text-center text-2xl font-extrabold">{t('onboarding.underage.title')}</Text>
        <Text className="text-center text-muted-foreground">{t('onboarding.underage.body')}</Text>
      </View>
      <View className="px-6 pb-6">
        <Button size="lg" onPress={() => void sessionStore.clear()}>
          <Text>{t('onboarding.underage.close')}</Text>
        </Button>
      </View>
    </SafeAreaView>
  );
}
