import { publicWebOrigin } from './public-web-url';

describe('publicWebOrigin', () => {
  it('ENG-78: defaults to the Nuxt dev origin when unset or blank', () => {
    expect(publicWebOrigin()).toBe('http://localhost:3001');
    expect(publicWebOrigin('   ')).toBe('http://localhost:3001');
  });

  it('ENG-78: returns the normalised origin (trailing slash dropped, case folded)', () => {
    expect(publicWebOrigin('https://HeartFlint.app/')).toBe('https://heartflint.app');
    expect(publicWebOrigin(' https://heartflint.app:8443 ')).toBe('https://heartflint.app:8443');
  });

  it.each([
    'not a url',
    'ftp://heartflint.app',
    'https://heartflint.app/app',
    'https://user:pass@heartflint.app',
    'https://heartflint.app/?x=1',
    'https://heartflint.app/#top',
  ])('rejects %p, which is not a bare HTTP(S) origin', (value) => {
    expect(() => publicWebOrigin(value)).toThrow(/PUBLIC_WEB_URL must be an HTTP\(S\) origin/);
  });
});
