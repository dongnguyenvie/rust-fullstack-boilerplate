import { usePathname } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState } from 'react-native';
import { useClient } from 'urql';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { openLegal } from '@/features/legal';
import { AcknowledgeModerationNoticeDocument, MyModerationNoticesDocument } from '@/graphql';
import { formatDate } from '@/lib/format-date';

type Notice = { id: string; createdAt: string };

/**
 * Moderator warnings (MOD-36..38): checked on open and on every foreground, shown one at a
 * time as a dialog that only "I understand" closes. Mount once in the root layout while the
 * member is in the main app. Hidden while the Community Guidelines page is open, then back.
 */
export function ModerationNotice() {
  const { t } = useTranslation();
  const client = useClient();
  const pathname = usePathname();
  const [notices, setNotices] = useState<Notice[]>([]);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const inFlight = useRef(false);

  const load = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    const { data } = await client.query(MyModerationNoticesDocument, {}, { requestPolicy: 'network-only' }).toPromise();
    inFlight.current = false;
    // A failed check keeps what is shown; the next foreground retries.
    if (data) setNotices(data.myModerationNotices.notices.map(({ id, createdAt }) => ({ id, createdAt })));
  }, [client]);

  useEffect(() => {
    void load();
    const sub = AppState.addEventListener('change', (next) => next === 'active' && void load());
    return () => sub.remove();
  }, [load]);

  const current = notices[0];

  async function acknowledge() {
    if (!current || sending) return;
    setSending(true);
    setFailed(false);
    const { error } = await client.mutation(AcknowledgeModerationNoticeDocument, { input: { id: current.id } }).toPromise();
    setSending(false);
    if (error) {
      setFailed(true);
      return;
    }
    setNotices((list) => list.filter((n) => n.id !== current.id));
  }

  const open = !!current && !pathname.startsWith('/legal');

  return (
    <AlertDialog open={open} onOpenChange={() => undefined}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('safety.moderationNotice.title')}</AlertDialogTitle>
          <AlertDialogDescription>
            {current
              ? t('safety.moderationNotice.body', { date: formatDate(current.createdAt) })
              : ''}
          </AlertDialogDescription>
          {failed ? <Text className="text-sm text-destructive">{t('safety.moderationNotice.failed')}</Text> : null}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button variant="link" onPress={() => openLegal('community-guidelines')}>
            <Text>{t('safety.moderationNotice.guidelines')}</Text>
          </Button>
          <Button disabled={sending} onPress={acknowledge}>
            <Text>{t('safety.moderationNotice.acknowledge')}</Text>
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
