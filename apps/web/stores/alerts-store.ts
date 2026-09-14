import { defineStore } from 'pinia';

/**
 * App-wide alert queue — the CleanOver `pushAlerts(message, { status })`
 * pattern brought over: actions enqueue, `SharedAppAlerts` (mounted once per
 * layout) renders the stack, and each alert dismisses itself.
 *
 * Lives in a store rather than per-component state for the same reason as the
 * original: the pusher is usually a store action or composable with no view
 * of its own, and the outcome must outlive whatever dialog triggered it —
 * a success toast for a dialog that just closed itself has nowhere else to go.
 *
 * WHO PUSHES — the one rule, so double-toasts cannot creep in: **the store
 * action that owns the outcome pushes both success and error.** A component
 * pushes only for an outcome no store owns. Dialogs keep their inline error
 * text as an additional surface, but never push the success their store
 * already pushed.
 */

export type AlertStatus = 'success' | 'error' | 'info' | 'warning';

export interface AppAlert {
  id: number;
  message: string;
  status: AlertStatus;
}

export interface PushAlertOptions {
  status?: AlertStatus;
  /** ms before auto-dismiss. Errors default longer — they carry the reading. */
  timeout?: number;
  /** Replace whatever is queued instead of stacking (CleanOver's showLastOnly). */
  showLastOnly?: boolean;
}

/** Bounded so a burst (a loop of failures) cannot wallpaper the screen. */
const MAX_STACK = 4;
const DEFAULT_TIMEOUT_MS = 4500;
const ERROR_TIMEOUT_MS = 7000;

export const useAlertsStore = defineStore('app-alerts', {
  state: () => ({
    alerts: [] as AppAlert[],
    /** In state (not module scope) so the store owns all its bookkeeping. */
    nextId: 1,
  }),

  actions: {
    push(message: string, options: PushAlertOptions = {}) {
      const status = options.status ?? 'info';
      const alert: AppAlert = { id: this.nextId++, message, status };

      this.alerts = options.showLastOnly ? [alert] : [...this.alerts, alert].slice(-MAX_STACK);

      const timeout = options.timeout ?? (status === 'error' ? ERROR_TIMEOUT_MS : DEFAULT_TIMEOUT_MS);
      // Deliberately not cleared on manual dismiss or stack eviction:
      // `dismiss` on a gone id is a no-op, ids never recycle, and a timer
      // registry would add more machinery than the 7s no-op it removes.
      setTimeout(() => this.dismiss(alert.id), timeout);
      return alert.id;
    },

    dismiss(id: number) {
      this.alerts = this.alerts.filter((alert) => alert.id !== id);
    },
  },
});

/** Call-site sugar mirroring the CleanOver signature. */
export function pushAlert(message: string, options?: PushAlertOptions) {
  return useAlertsStore().push(message, options);
}
