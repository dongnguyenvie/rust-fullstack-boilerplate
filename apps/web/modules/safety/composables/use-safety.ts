import type { SafetyDialog, SafetyTarget } from '../safety-types';

/**
 * Block and report from anywhere (WEB-67..70). Callers open a dialog here;
 * `SafetyHost`, mounted once in the app layout, shows it, so the dialog and
 * its confirmation outlive the page that opened it. `blocked` lists the
 * members blocked in this tab: the deck, likes-you and the match lists drop
 * them at once, before any refetch (SAF-3).
 */
export function useSafety() {
  const dialog = useState<SafetyDialog | null>('safety-dialog', () => null);
  const blocked = useState<string[]>('safety-blocked', () => []);

  function openBlock(target: SafetyTarget) {
    dialog.value = { kind: 'block', target };
  }

  function openReport(target: SafetyTarget) {
    dialog.value = { kind: 'report', target };
  }

  function close() {
    dialog.value = null;
  }

  function markBlocked(userId: string) {
    if (!blocked.value.includes(userId)) blocked.value = [...blocked.value, userId];
  }

  return { dialog, blocked, openBlock, openReport, close, markBlocked };
}
