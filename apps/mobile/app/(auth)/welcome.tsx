import { useRouter } from 'expo-router';
import { Flame } from 'lucide-react-native';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';

export default function WelcomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <SafeAreaView className="flex-1 bg-brand">
      <View className="flex-1 items-center justify-center gap-4 px-8">
        <View className="size-24 items-center justify-center rounded-full bg-white shadow-lg shadow-black/30">
          <Flame size={48} color="#7444C0" />
        </View>
        <Text className="text-4xl font-extrabold text-white">{t('common.appName')}</Text>
        <Text className="text-xl font-semibold text-white">{t('welcome.tagline')}</Text>
        <Text className="text-center text-white/80">{t('welcome.subtitle')}</Text>
      </View>
      <View className="gap-3 px-8 pb-6">
        <Button size="lg" className="bg-white" onPress={() => router.replace('/(tabs)/discover')}>
          <Text className="text-brand">{t('welcome.getStarted')}</Text>
        </Button>
        <Button variant="ghost" size="lg" onPress={() => router.replace('/(tabs)/discover')}>
          <Text className="text-white">{t('welcome.haveAccount')}</Text>
        </Button>
      </View>
    </SafeAreaView>
  );
}
