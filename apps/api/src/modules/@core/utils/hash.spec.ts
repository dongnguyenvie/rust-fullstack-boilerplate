import { hashToMd5, sha256Hex } from './hash';

describe('sha256Hex', () => {
  it('is the hex sha256 of the trimmed input', () => {
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(sha256Hex('  abc \n')).toBe(sha256Hex('abc'));
  });

  it('hashes empty and nullish input as the empty string', () => {
    expect(sha256Hex(undefined as unknown as string)).toBe(sha256Hex(''));
  });
});

describe('hashToMd5', () => {
  it('is a stable 32-char hex digest of a string', () => {
    expect(hashToMd5('abc')).toBe('900150983cd24fb0d6963f7d28e17f72');
  });

  it('hashes objects and arrays by their JSON', () => {
    expect(hashToMd5({ a: 1 })).toBe(hashToMd5('{"a":1}'));
    expect(hashToMd5([1, 2])).toBe(hashToMd5('[1,2]'));
    expect(hashToMd5({ a: 1 })).not.toBe(hashToMd5({ a: 2 }));
  });
});
