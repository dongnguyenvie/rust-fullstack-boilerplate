import type { Locale } from '@repo/core';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Text } from '@/components/ui/text';
import { setLocale } from './index';

export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  return (
    <View className="gap-2">
      <Text className="text-sm text-muted-foreground">{t('common.language')}</Text>
      <Tabs value={i18n.language} onValueChange={(v) => setLocale(v as Locale)}>
        <TabsList>
          <TabsTrigger value="en"><Text>{t('common.english')}</Text></TabsTrigger>
          <TabsTrigger value="vi"><Text>{t('common.vietnamese')}</Text></TabsTrigger>
        </TabsList>
      </Tabs>
    </View>
  );
}
