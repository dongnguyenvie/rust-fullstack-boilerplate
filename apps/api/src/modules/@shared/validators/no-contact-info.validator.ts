import { HttpStatus } from '@nestjs/common';
import { ErrorCode, findContactInfo, type TextRule } from '@repo/core';
import { DomainError } from '@core/errors/domain-error';

/** PRO-74: a contact-info refusal, carrying the field and the rule that matched. */
export class TextContactInfoError extends DomainError<typeof ErrorCode.TEXT_CONTACT_INFO> {
  constructor(
    readonly field: string,
    readonly rule: TextRule,
  ) {
    super(ErrorCode.TEXT_CONTACT_INFO, HttpStatus.BAD_REQUEST, { field, rule });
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
