import { useTranslation } from 'react-i18next';
import { Screen } from '@/components/screen';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Text } from '@/components/ui/text';

export default function ChatScreen() {
  const { t } = useTranslation();
  return (
    <Screen title={t('chat.title')}>
      <Input placeholder={t('chat.title')} />
      <Separator />
      <Card><CardContent><Text className="text-muted-foreground">{t('chat.empty')}</Text></CardContent></Card>
    </Screen>
  );
}
