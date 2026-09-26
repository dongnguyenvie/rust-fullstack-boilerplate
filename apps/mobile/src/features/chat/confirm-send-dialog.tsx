import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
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

/** CHA-61: "Are you sure?" before a message the server flagged as possibly offensive. */
export function ConfirmSendDialog({
  open,
  name,
  onEdit,
  onSend,
}: {
  open: boolean;
  name: string;
  onEdit: () => void;
  onSend: () => void;
}) {
  const { t } = useTranslation();
  // The primitive closes before it calls the action's onPress, so any close that is not "Send anyway" is "Edit".
  const sending = useRef(false);
  const onOpenChange = (next: boolean) => {
    if (next) return;
    sending.current = false;
    queueMicrotask(() => {
      if (!sending.current) onEdit();
    });
  };
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('chat.confirm.title')}</AlertDialogTitle>
          <AlertDialogDescription>{t('chat.confirm.body', { name })}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>
            <Text>{t('chat.confirm.edit')}</Text>
          </AlertDialogCancel>
          <AlertDialogAction
            className="bg-pass"
            onPress={() => {
              sending.current = true;
              onSend();
            }}
          >
            <Text>{t('chat.confirm.send')}</Text>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
