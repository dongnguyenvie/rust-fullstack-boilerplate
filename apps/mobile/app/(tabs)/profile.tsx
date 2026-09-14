import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/components/screen';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Text } from '@/components/ui/text';
import { LanguageSwitcher } from '@/features/i18n/language-switcher';

export default function ProfileScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [push, setPush] = useState(true);
  return (
    <Screen title={t('profile.title')}>
      <View className="items-center gap-2">
        <Avatar alt="Profile" className="size-24"><AvatarFallback><Text className="text-3xl">HF</Text></AvatarFallback></Avatar>
      </View>
      <Card>
        <CardContent className="gap-4">
          <LanguageSwitcher />
          <Separator />
          <View className="flex-row items-center justify-between">
            <Text>{t('profile.notifications')}</Text>
            <Switch checked={push} onCheckedChange={setPush} />
          </View>
        </CardContent>
      </Card>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="outline"><Text>{t('profile.signOut')}</Text></Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('profile.signOutTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('profile.signOutBody')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel><Text>{t('profile.cancel')}</Text></AlertDialogCancel>
            <AlertDialogAction onPress={() => router.replace('/(auth)/welcome')}><Text>{t('profile.confirm')}</Text></AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Screen>
  );
}
