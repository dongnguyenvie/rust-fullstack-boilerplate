/** RFC 5322 addr-spec, simplified to the dot-atom form real mail providers accept. */
const ADDR_SPEC =
  /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

export const MAX_EMAIL_LENGTH = 254;

/** Trim and lower-case (ACC-1). Identity uniqueness uses this form. */
export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return email.length > 0 && email.length <= MAX_EMAIL_LENGTH && ADDR_SPEC.test(email);
}

/** Canonical form for ban-list checks (ACC-73): drops `+tag` and, for Gmail, dots. */
export function canonicalEmail(raw: string): string {
  const [local = '', domainRaw = ''] = normalizeEmail(raw).split('@');
  let domain = domainRaw;
  let name = local.split('+')[0] ?? '';
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    domain = 'gmail.com';
    name = name.replace(/\./g, '');
  }
  return `${name}@${domain}`;
}
