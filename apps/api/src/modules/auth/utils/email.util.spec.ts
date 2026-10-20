import { canonicalEmail, isPhoneUserEmail, isValidEmail, normalizeEmail, phoneUserEmail } from './email.util';

describe('email utils', () => {
  it('ACC-1: trims and lower-cases', () => {
    expect(normalizeEmail('  Foo@Example.COM ')).toBe('foo@example.com');
  });

  it.each(['a@b.co', 'first.last+tag@sub.example.com'])('accepts %s', (e) =>
    expect(isValidEmail(e)).toBe(true),
  );
  it.each(['', 'nope', 'a@b', 'a@@b.co', '.a@b.co', `${'a'.repeat(300)}@b.co`])('rejects %p', (e) =>
    expect(isValidEmail(e)).toBe(false),
  );

  it('ACC-73: canonical form drops +tag and Gmail dots', () => {
    expect(canonicalEmail('John.Doe+spam@Gmail.com')).toBe('johndoe@gmail.com');
    expect(canonicalEmail('a.b+x@googlemail.com')).toBe('ab@gmail.com');
    expect(canonicalEmail('a.b+x@example.com')).toBe('a.b@example.com');
  });

  it('ACC-152: phone placeholder emails are recognised', () => {
    expect(isPhoneUserEmail(phoneUserEmail('u1'))).toBe(true);
    expect(isPhoneUserEmail('a@b.co')).toBe(false);
  });
});
