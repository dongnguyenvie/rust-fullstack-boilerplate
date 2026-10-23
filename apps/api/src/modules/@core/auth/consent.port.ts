/**
 * Port (ENG-473): `ConsentGuard` asks whether the member accepted the current Terms and Privacy
 * (ACC-27). The auth module's `ConsentService` implements it and binds the token.
 */
export interface ConsentChecker {
  hasCurrent(userId: string): Promise<boolean>;
}

export const CONSENT_CHECKER = Symbol('CONSENT_CHECKER');
