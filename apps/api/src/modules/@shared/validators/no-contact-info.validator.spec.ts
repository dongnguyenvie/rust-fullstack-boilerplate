import { HttpStatus } from '@nestjs/common';
import { ErrorCode, TextRule } from '@repo/core';
import { DomainError } from '@core/errors/domain-error';
import { TextContactInfoError, assertNoContactInfo } from './no-contact-info.validator';

function ruleOf(text: string): TextRule | null {
  try {
    assertNoContactInfo(text, 'bio');
    return null;
  } catch (e) {
    return (e as TextContactInfoError).rule;
  }
}

describe('assertNoContactInfo', () => {
  it.each([null, undefined, '', 'I love hiking and coffee', 'Line cook, 25 years old', 'snap decisions'])(
    'accepts clean text (%p)',
    (text) => {
      expect(() => assertNoContactInfo(text, 'bio')).not.toThrow();
    },
  );

  it.each(['+84 90 123 4567', '0901.234.567', '(090) 1234-567'])(
    'PRO-70: rejects a phone number (%p)',
    (text) => {
      expect(ruleOf(text)).toBe(TextRule.PHONE);
    },
  );

  it.each(['see https://x.y', 'www.site', 'mysite.com', 'HEARTFLINT.VN'])(
    'PRO-71: rejects a link (%p)',
    (text) => {
      expect(ruleOf(text)).toBe(TextRule.LINK);
    },
  );

  it.each(['mail me a@b.co', 'john (at) gmail (dot) com'])('PRO-72: rejects an email (%p)', (text) => {
    expect(ruleOf(text)).toBe(TextRule.EMAIL);
  });

  it.each(['@john_99', 'hi, @john_99', 'ig: john', 'zalo - abc', 'ig john_99', 'line: jane'])(
    'PRO-73: rejects a social handle (%p)',
    (text) => {
      expect(ruleOf(text)).toBe(TextRule.SOCIAL_HANDLE);
    },
  );

  it.each([
    'follow @john_99',
    'find me on @john',
    'me @ john_99',
    'dm @ jane_doe',
    'msg @ john99',
    'hello@johnny',
  ])('PRO-73: rejects an @handle after a word and a space (%p)', (text) => {
    expect(ruleOf(text)).toBe(TextRule.SOCIAL_HANDLE);
  });

  it.each(['dinner @ 7pm', 'coffee @ noon', 'me @ home', 'a lone @ here', 'beers @ the park', 'hi @ab'])(
    'PRO-73: accepts a lone or spaced @ in prose (%p)',
    (text) => {
      expect(ruleOf(text)).toBeNull();
    },
  );

  it.each(['write to john @ gmail.com', 'follow john_99@gmail.com', 'jane @gmail.com'])(
    'PRO-72: an email is flagged once, as EMAIL not SOCIAL_HANDLE (%p)',
    (text) => {
      expect(ruleOf(text)).toBe(TextRule.EMAIL);
    },
  );

  it('PRO-74: refuses with TEXT_CONTACT_INFO (400) carrying field and rule', () => {
    let error: TextContactInfoError | undefined;
    try {
      assertNoContactInfo('call 0901234567', 'prompt.answer');
    } catch (e) {
      error = e as TextContactInfoError;
    }
    expect(error).toBeInstanceOf(DomainError);
    expect(error!.code).toBe(ErrorCode.TEXT_CONTACT_INFO);
    expect(error!.getStatus()).toBe(HttpStatus.BAD_REQUEST);
    expect(error!.getResponse()).toEqual(
      expect.objectContaining({
        code: ErrorCode.TEXT_CONTACT_INFO,
        field: 'prompt.answer',
        rule: TextRule.PHONE,
      }),
    );
  });
});
