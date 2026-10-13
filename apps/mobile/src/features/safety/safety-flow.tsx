import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDialog } from '@/components/confirm-dialog';
import { errorMessage } from '@/lib/graphql';
import { memberBlocked } from './blocked';
import { ReportSheet } from './report-sheet';
import { useBlockUser, type SafetyTarget } from './use-safety';

/**
 * Block confirm (`useDialog`) + report sheet for a screen. `onDone` runs once the member is blocked
 * (directly, or when the report confirmation closes) and their lists are cleaned, so the
 * screen can leave. Render `element` once in the screen.
 */
export function useSafetyFlow({ onDone, onError }: { onDone: (target: SafetyTarget) => void; onError: (message: string) => void }) {
  const { t } = useTranslation();
  const dialog = useDialog();
  const { block, fetching } = useBlockUser();
  const [reporting, setReporting] = useState<SafetyTarget | null>(null);

  /** SAF-1: block only after a confirm. SAF-5: nothing tells the other member. SAF-6: no unblock. */
  async function askBlock(target: SafetyTarget) {
    const confirmed = await dialog.confirm({
      title: t('safety.block.title', { name: target.name }),
      body: t('safety.block.body'),
      confirmLabel: t('safety.block.confirm'),
      destructive: true,
    });
    if (!confirmed) return;
    const result = await block(target);
    if (!result.ok) return onError(errorMessage(t, 'safety', result.error));
    onDone(target);
  }

  const element = (
    <ReportSheet
      target={reporting}
      onClose={() => setReporting(null)}
      onReported={(target) => {
        setReporting(null);
        memberBlocked(target);
        onDone(target);
      }}
    />
  );

  /** `reporting`: the report sheet is up; the server may end the match meanwhile, so the screen stays put. */
  return { askBlock: (target: SafetyTarget) => void askBlock(target), askReport: setReporting, busy: fetching, reporting: reporting !== null, element };
}
