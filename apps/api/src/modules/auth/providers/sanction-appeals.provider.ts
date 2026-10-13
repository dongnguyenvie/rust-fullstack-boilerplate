import type { BanListQuery } from '../services/ban-list.checker';

/** DI token for the appeal offer on a banned / suspended sign-in. The moderation module binds the real one. */
export const SANCTION_APPEALS = 'SANCTION_APPEALS';

/** MOD-81: the extras an `ACCOUNT_BANNED` / `ACCOUNT_SUSPENDED` refusal carries. */
export interface AppealOffer {
  /** `NONE`, `PENDING`, `UPHELD`, `OVERTURNED` or `UNAVAILABLE`. */
  appealStatus: string;
  /** The sanction's reason key, e.g. `harassment`; null when no member action is behind the refusal. */
  reasonCategory: string | null;
  /** Single-use, 30 min; only with `appealStatus = NONE`. */
  appealToken: string | null;
}

export interface SanctionAppeals {
  /** The member's current ban or suspension. */
  forUser(userId: string): Promise<AppealOffer>;
  /** The ban behind a ban-list hit. */
  forBanList(query: BanListQuery): Promise<AppealOffer>;
}
