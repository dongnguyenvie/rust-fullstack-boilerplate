import { Undo2 } from 'lucide-react-native';
import { Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { BottomSheet } from '@/components/bottom-sheet';
import { useDialog } from '@/components/confirm-dialog';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/lib/use-theme-colors';
import { COLORS } from '@/lib/colors';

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
  const dialog = useDialog();

  async function confirmUnsend(id: string) {
    const confirmed = await dialog.confirm({
      title: t('chat.unsend.title'),
      body: t('chat.unsend.body'),
      confirmLabel: t('chat.unsend.confirm'),
      destructive: true,
    });
    if (confirmed) onUnsend(id);
  }

  return (
    <BottomSheet open={messageId !== null} onClose={onClose} className="px-4">
      <Pressable
        className="flex-row items-center gap-3 rounded-md px-3 py-4 active:bg-accent"
        onPress={() => {
          onClose();
          if (messageId) void confirmUnsend(messageId);
        }}
      >
        <Undo2 size={22} color={COLORS.pass} />
        <Text className="text-base font-semibold text-pass">{t('chat.unsend.action')}</Text>
      </Pressable>
      <Pressable className="items-center rounded-md px-3 py-4 active:bg-accent" onPress={onClose}>
        <Text className="text-base text-muted-foreground">{t('common.cancel')}</Text>
      </Pressable>
    </BottomSheet>
  );
}
