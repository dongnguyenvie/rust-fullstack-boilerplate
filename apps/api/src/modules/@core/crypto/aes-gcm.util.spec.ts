import { decryptString, encryptString, setEncryptionKey } from './aes-gcm.util';

const KEY = Buffer.alloc(32, 7).toString('base64');
const OTHER_KEY = Buffer.alloc(32, 9).toString('base64');

describe('aes-gcm.util', () => {
  beforeEach(() => setEncryptionKey(KEY));
  afterAll(() => setEncryptionKey(undefined));

  it('round-trips unicode text', () => {
    const plain = 'TOTP secret: JBSWY3DPEHPK3PXP · Xin chào 💘';
    expect(decryptString(encryptString(plain))).toBe(plain);
  });

  it('produces iv:tag:ciphertext with a fresh IV every time', () => {
    const a = encryptString('same');
    const b = encryptString('same');
    const [iv = '', tag = ''] = a.split(':');
    expect(a.split(':')).toHaveLength(3);
    expect(a).not.toBe(b);
    expect(Buffer.from(iv, 'base64')).toHaveLength(12);
    expect(Buffer.from(tag, 'base64')).toHaveLength(16);
  });

  it('refuses tampered ciphertext', () => {
    const [iv, tag, ct = ''] = encryptString('secret').split(':');
    const bytes = Buffer.from(ct, 'base64');
    bytes[0] = (bytes[0] ?? 0) ^ 0xff;
    expect(() => decryptString([iv, tag, bytes.toString('base64')].join(':'))).toThrow(/Decryption failed/);
  });

  it('refuses decryption under another key', () => {
    const ciphertext = encryptString('secret');
    setEncryptionKey(OTHER_KEY);
    expect(() => decryptString(ciphertext)).toThrow(/Decryption failed/);
  });

  it('refuses malformed input', () => {
    expect(() => decryptString('nope')).toThrow(/Invalid ciphertext format/);
    const [, tag, ct] = encryptString('x').split(':');
    expect(() => decryptString([Buffer.alloc(8).toString('base64'), tag, ct].join(':'))).toThrow(
      /Invalid IV length/,
    );
    const [iv] = encryptString('x').split(':');
    expect(() => decryptString([iv, Buffer.alloc(4).toString('base64'), ct].join(':'))).toThrow(
      /Invalid auth tag length/,
    );
  });

  it('ENG-75: refuses to run without a key or with a key that is not 32 bytes', () => {
    setEncryptionKey(undefined);
    expect(() => encryptString('x')).toThrow(/APP_ENCRYPTION_KEY is not set/);
    setEncryptionKey(Buffer.alloc(16).toString('base64'));
    expect(() => encryptString('x')).toThrow(/exactly 32 bytes \(got 16\)/);
  });
});
