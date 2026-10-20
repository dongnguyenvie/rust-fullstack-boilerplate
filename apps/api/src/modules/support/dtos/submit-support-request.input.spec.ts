import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SupportCategory } from '@repo/core';
import { SubmitSupportRequestInput } from './submit-support-request.input';

/** What the global `ValidationPipe({ transform: true })` does with a GraphQL input. */
async function errorsOf(input: Record<string, unknown>) {
  const errors = await validate(
    plainToInstance(SubmitSupportRequestInput, { category: SupportCategory.BUG, ...input }),
  );
  return errors.map((e) => e.property);
}

describe('SubmitSupportRequestInput', () => {
  it('APP-15: accepts a message of 10 to 2000 characters', async () => {
    expect(await errorsOf({ message: 'x'.repeat(10) })).toEqual([]);
    expect(await errorsOf({ message: 'x'.repeat(2000) })).toEqual([]);
  });

  it('APP-15: refuses a message under 10 or over 2000 characters', async () => {
    expect(await errorsOf({ message: 'x'.repeat(9) })).toEqual(['message']);
    expect(await errorsOf({ message: 'x'.repeat(2001) })).toEqual(['message']);
  });

  it('APP-15: counts the message after trimming, as it is stored', async () => {
    expect(await errorsOf({ message: `   ${'x'.repeat(9)}    ` })).toEqual(['message']);
    expect(await errorsOf({ message: `  ${'x'.repeat(2000)}  ` })).toEqual([]);
  });

  it('APP-20a: takes only the six categories', async () => {
    for (const category of Object.values(SupportCategory))
      expect(await errorsOf({ category, message: 'long enough text' })).toEqual([]);
    expect(await errorsOf({ category: 'PAYMENT', message: 'long enough text' })).toEqual(['category']);
  });

  it('checks the optional email, locale and screenshot id', async () => {
    expect(
      await errorsOf({
        message: 'long enough text',
        email: 'not-an-email',
        locale: 'fr',
        attachmentFileId: 'abc',
      }),
    ).toEqual(['email', 'locale', 'attachmentFileId']);
  });
});
