import { normalizeKeyPrefix, storageKeys } from './storage-keys';

describe('normalizeKeyPrefix', () => {
  it.each([
    [undefined, ''],
    ['', ''],
    ['dev/alice', 'dev/alice/'],
    ['/dev/alice/', 'dev/alice/'],
    ['//dev//', 'dev/'],
    ['x', 'x/'],
  ])('normalises %p to %p with a single trailing slash (ENG-44)', (raw, expected) => {
    expect(normalizeKeyPrefix(raw)).toBe(expected);
  });
});

describe('storageKeys', () => {
  it('puts uploads under files/<userId>/<feature>[/<folder>] (ENG-48)', () => {
    expect(storageKeys.fileFolder('u1', 'PROFILE_PHOTO')).toBe('files/u1/profile_photo');
    expect(storageKeys.fileFolder('u1', 'CHAT_PHOTO', 'c1')).toBe('files/u1/chat_photo/c1');
    expect(storageKeys.fileFolder('u1', 'CHAT_PHOTO', null)).toBe('files/u1/chat_photo');
  });

  it('keys the blur copy under the user without exposing the photo id (MAT-27, ENG-48)', () => {
    const key = storageKeys.blur('u1', 'photo-123');
    expect(key).toMatch(/^derived\/u1\/blur\/[0-9a-f]{40}\.jpg$/);
    expect(key).not.toContain('photo-123');
    expect(storageKeys.blur('u1', 'photo-123')).toBe(key);
    expect(storageKeys.blur('u1', 'photo-456')).not.toBe(key);
  });

  it('builds the moderation, evidence and export keys (MOD-7, SAF-12, ENG-48)', () => {
    expect(storageKeys.heldRejection('r1')).toBe('moderation/rejected/r1');
    expect(storageKeys.evidenceFolder('s1')).toBe('evidence/s1');
    expect(storageKeys.dataExport('u1', 'e1')).toBe('exports/u1/e1.zip');
  });
});
