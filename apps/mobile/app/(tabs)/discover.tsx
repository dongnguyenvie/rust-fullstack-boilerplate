import { Heart, Star, X } from 'lucide-react-native';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/components/screen';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';

export default function DiscoverScreen() {
  const { t } = useTranslation();
  return (
    <Screen title={t('discover.title')}>
      <Card className="overflow-hidden p-0">
        <Skeleton className="h-96 w-full rounded-none" />
        <CardContent className="gap-2 py-4">
          <Badge variant="secondary" className="self-start"><Text>{t('discover.title')}</Text></Badge>
          <Text className="text-muted-foreground">{t('discover.empty')}</Text>
        </CardContent>
      </Card>
      <View className="flex-row items-center justify-center gap-6">
        <Button variant="pass" size="action" accessibilityLabel={t('discover.pass')}><X size={32} color="#F06795" /></Button>
        <Button variant="superLike" size="icon" accessibilityLabel={t('discover.superLike')}><Star size={24} color="#3CA3E8" /></Button>
        <Button variant="like" size="action" accessibilityLabel={t('discover.like')}><Heart size={32} color="#21D07C" /></Button>
      </View>
    </Screen>
  );
}
