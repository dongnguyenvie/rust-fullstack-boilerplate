import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useDialog } from '@/shared/components/confirm-dialog';

/**
 * CHA-61: "Are you sure?" before a message the server flagged as possibly offensive. Opens
 * whenever `confirming` is set; "Send anyway" calls `onSend`, any other close is "Edit".
 */
export function useConfirmSend({
  confirming,
  name,
  onEdit,
  onSend,
}: {
  confirming: unknown;
  name: string;
  onEdit: () => void;
  onSend: () => void;
}) {
  const { t } = useTranslation();
  const dialog = useDialog();
  useEffect(() => {
    if (!confirming) return;
    void dialog
      .confirm({
        title: t('chat.confirm.title'),
        body: t('chat.confirm.body', { name }),
        confirmLabel: t('chat.confirm.send'),
        cancelLabel: t('chat.confirm.edit'),
        destructive: true,
      })
      .then((send) => (send ? onSend() : onEdit()));
    // Once per flagged message: the handlers read the request the dialog was opened for.
  }, [confirming]);
}
