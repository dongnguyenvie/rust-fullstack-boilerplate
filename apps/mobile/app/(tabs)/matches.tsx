import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/components/screen';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Text } from '@/components/ui/text';

export default function MatchesScreen() {
  const { t } = useTranslation();
  return (
    <Screen title={t('matches.title')}>
      <View className="flex-row gap-3">
        {['A', 'B', 'C'].map((n) => (
          <View key={n} className="items-center gap-1">
            <Avatar alt={n} className="size-16 border-2 border-like"><AvatarFallback><Text>{n}</Text></AvatarFallback></Avatar>
            <Badge variant="like"><Text>{t('matches.new')}</Text></Badge>
          </View>
        ))}
      </View>
      <Card><CardContent><Text className="text-muted-foreground">{t('matches.empty')}</Text></CardContent></Card>
    </Screen>
  );
}
