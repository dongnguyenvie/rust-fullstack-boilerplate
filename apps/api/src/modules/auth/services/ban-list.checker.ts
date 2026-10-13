/** DI token for the ban-list implementation. The moderation module binds the real one. */
export const BAN_LIST_CHECKER = 'BAN_LIST_CHECKER';

export interface BanListQuery {
  /** Canonical email (ACC-73), or null when the provider gave none. */
  email: string | null;
  /** `google:<sub>` / `apple:<sub>`; null for plain email sign-in. */
  subject: string | null;
  /** E.164 phone number (ACC-156); omitted by callers that have none. */
  phone?: string | null;
}

export interface BanListChecker {
  /** True when any value is on the ban list. Called before a user or a session is created. */
  isBanned(query: BanListQuery): Promise<boolean>;
}

/** Default until moderation lands: nobody is banned. */
export class NoopBanListChecker implements BanListChecker {
  async isBanned(): Promise<boolean> {
    return false;
  }
}
