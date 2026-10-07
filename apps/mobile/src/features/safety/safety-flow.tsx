import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '@/lib/graphql';
import { memberBlocked } from './blocked';
import { BlockDialog } from './block-dialog';

import { ReportSheet } from './report-sheet';
import { useBlockUser, type SafetyTarget } from './use-safety';

/**
 * Block confirm + report sheet for a screen. `onDone` runs once the member is blocked
 * (directly, or when the report confirmation closes) and their lists are cleaned, so the
 * screen can leave. Render `element` once in the screen.
 */
export function useSafetyFlow({ onDone, onError }: { onDone: (target: SafetyTarget) => void; onError: (message: string) => void }) {
  const { t } = useTranslation();
  const { block, fetching } = useBlockUser();
  const [blocking, setBlocking] = useState<SafetyTarget | null>(null);
  const [reporting, setReporting] = useState<SafetyTarget | null>(null);

  async function confirmBlock() {
    const target = blocking;
    setBlocking(null);
    if (!target) return;
    const result = await block(target);
    if (!result.ok) return onError(errorMessage(t, 'safety', result.error));
    onDone(target);
  }

  const element = (
    <>
      <BlockDialog
        open={blocking !== null}
        name={blocking?.name ?? ''}
        onOpenChange={(open) => !open && setBlocking(null)}
        onConfirm={() => void confirmBlock()}
      />
      <ReportSheet
        target={reporting}
        onClose={() => setReporting(null)}
        onReported={(target) => {
          setReporting(null);
          memberBlocked(target);
          onDone(target);
        }}
      />
    </>
  );

  /** `reporting`: the report sheet is up; the server may end the match meanwhile, so the screen stays put. */
  return { askBlock: setBlocking, askReport: setReporting, busy: fetching, reporting: reporting !== null, element };
}
