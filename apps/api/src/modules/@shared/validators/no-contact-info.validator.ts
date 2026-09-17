import { HttpException, HttpStatus } from '@nestjs/common';
import { findContactInfo, type TextRule } from '@repo/core';

/** PRO-74: wire value of the `code` on a contact-info refusal. */
export const TEXT_CONTACT_INFO = 'TEXT_CONTACT_INFO';

/** Same body shape as the other domain errors (ACC-91), plus the field and the rule that matched. */
export class TextContactInfoError extends HttpException {
  constructor(
    readonly field: string,
    readonly rule: TextRule,
  ) {
    const code = TEXT_CONTACT_INFO;
    super({ statusCode: HttpStatus.BAD_REQUEST, code, message: code, error: code, field, rule }, HttpStatus.BAD_REQUEST);
  }
}

/**
 * PRO-70..74: throws `TEXT_CONTACT_INFO` when member-written text carries a phone
 * number, link, email or social handle. The checker lives in `@repo/core` so
 * clients can warn while typing; this call is the authoritative one.
 */
export function assertNoContactInfo(text: string | null | undefined, field: string): void {
  const rule = findContactInfo(text);
  if (rule) throw new TextContactInfoError(field, rule);
}
