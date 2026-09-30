import { Undo2 } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Text } from '@/components/ui/text';

const PASS = '#F06795';

/**
 * CHA-94: the long-press menu of my own message (still unsendable), then the
 * confirmation "Unsend this message? It will be removed for both of you."
 */
export function UnsendMenu({
  messageId,
  onClose,
  onUnsend,
}: {
  messageId: string | null;
  onClose: () => void;
  onUnsend: (messageId: string) => void;
}) {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState<string | null>(null);
  return (
    <>
      <Modal visible={messageId !== null} transparent animationType="slide" onRequestClose={onClose}>
        <View className="flex-1 justify-end">
          <Pressable className="absolute inset-0 bg-black/40" onPress={onClose} aria-label={t('chat.unsend.cancel')} />
          <SafeAreaView edges={['bottom']} className="rounded-t-card bg-background px-4 pb-4 pt-3">
            <View className="mb-3 h-1 w-10 self-center rounded-full bg-muted" />
            <Pressable
              className="flex-row items-center gap-3 rounded-md px-3 py-4 active:bg-accent"
              onPress={() => {
                setConfirming(messageId);
                onClose();
              }}
            >
              <Undo2 size={22} color={PASS} />
              <Text className="text-base font-semibold text-pass">{t('chat.unsend.action')}</Text>
            </Pressable>
            <Pressable className="items-center rounded-md px-3 py-4 active:bg-accent" onPress={onClose}>
              <Text className="text-base text-muted-foreground">{t('chat.unsend.cancel')}</Text>
            </Pressable>
          </SafeAreaView>
        </View>
      </Modal>
      <AlertDialog open={confirming !== null} onOpenChange={(open) => !open && setConfirming(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('chat.unsend.title')}</AlertDialogTitle>
            <AlertDialogDescription>{t('chat.unsend.body')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              <Text>{t('chat.unsend.cancel')}</Text>
            </AlertDialogCancel>
            <AlertDialogAction className="bg-pass" onPress={() => confirming && onUnsend(confirming)}>
              <Text>{t('chat.unsend.confirm')}</Text>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
