import { Undo2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { BottomSheet } from '@/components/bottom-sheet';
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
import { useThemeColors } from '@/lib/theme';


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
  const colors = useThemeColors();
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState<string | null>(null);
  return (
    <>
      <BottomSheet open={messageId !== null} onClose={onClose} className="px-4">
        <Pressable
          className="flex-row items-center gap-3 rounded-md px-3 py-4 active:bg-accent"
          onPress={() => {
            setConfirming(messageId);
            onClose();
          }}
        >
          <Undo2 size={22} color={colors.pass} />
          <Text className="text-base font-semibold text-pass">{t('chat.unsend.action')}</Text>
        </Pressable>
        <Pressable className="items-center rounded-md px-3 py-4 active:bg-accent" onPress={onClose}>
          <Text className="text-base text-muted-foreground">{t('common.cancel')}</Text>
        </Pressable>
      </BottomSheet>
      <AlertDialog open={confirming !== null} onOpenChange={(open) => !open && setConfirming(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('chat.unsend.title')}</AlertDialogTitle>
            <AlertDialogDescription>{t('chat.unsend.body')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              <Text>{t('common.cancel')}</Text>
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
