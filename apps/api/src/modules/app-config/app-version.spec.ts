import { isBelow, parseVersion } from './app-version';

describe('parseVersion', () => {
  it('APP-24: reads major.minor.patch as numbers', () => {
    expect(parseVersion('1.12.3')).toEqual([1, 12, 3]);
    expect(parseVersion('  2.0.10 ')).toEqual([2, 0, 10]);
  });

  it('APP-24: ignores pre-release and build suffixes', () => {
    expect(parseVersion('1.2.3-beta.1')).toEqual([1, 2, 3]);
    expect(parseVersion('1.2.3+456')).toEqual([1, 2, 3]);
  });

  it('APP-24: answers null for anything that is not a version', () => {
    expect(parseVersion(null)).toBeNull();
    expect(parseVersion(undefined)).toBeNull();
    expect(parseVersion('')).toBeNull();
    expect(parseVersion('1.2')).toBeNull();
    expect(parseVersion('v1.2.3')).toBeNull();
    expect(parseVersion('abc')).toBeNull();
  });
});

describe('isBelow', () => {
  it('APP-24: compares numerically, not as strings', () => {
    expect(isBelow('1.9.0', '1.10.0')).toBe(true);
    expect(isBelow('1.10.0', '1.9.0')).toBe(false);
    expect(isBelow('9.0.0', '10.0.0')).toBe(true);
  });

  it('APP-24: major wins over minor, minor over patch', () => {
    expect(isBelow('1.99.99', '2.0.0')).toBe(true);
    expect(isBelow('2.0.0', '1.99.99')).toBe(false);
    expect(isBelow('1.2.9', '1.3.0')).toBe(true);
    expect(isBelow('1.2.3', '1.2.4')).toBe(true);
    expect(isBelow('1.2.4', '1.2.3')).toBe(false);
  });

  it('APP-22: an equal version is not below the minimum', () => {
    expect(isBelow('1.2.3', '1.2.3')).toBe(false);
  });

  it('APP-24: builds are ignored when comparing', () => {
    expect(isBelow('1.2.3+99', '1.2.3+100')).toBe(false);
    expect(isBelow('1.2.3-rc.1', '1.2.3')).toBe(false);
  });

  it('APP-27: an unparsable or missing side never counts as outdated', () => {
    expect(isBelow('garbage', '2.0.0')).toBe(false);
    expect(isBelow('1.0.0', null)).toBe(false);
    expect(isBelow(undefined, '1.0.0')).toBe(false);
    expect(isBelow(null, undefined)).toBe(false);
  });
});
