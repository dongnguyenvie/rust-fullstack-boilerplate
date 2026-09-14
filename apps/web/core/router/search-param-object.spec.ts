import { describe, expect, it } from '@jest/globals';
import {
  cleanSearchParamObject,
  generateSearchQueryString,
  isManagedSearchParam,
  parseSearchParam,
  stringifySearchParam,
} from './search-param-object';

describe('search-param-object', () => {
  it('round-trips supported scalar and array types', () => {
    const params = {
      location: 'Hanoi',
      minAge: 2,
      instantBook: true,
      amenities: ['Hot tub', 'Wifi'],
      ratings: [4, 5],
      flags: [true, false],
    };

    expect(parseSearchParam(stringifySearchParam(params))).toEqual(params);
  });

  it('round-trips values containing delimiter characters', () => {
    const params = {
      location: 'Ha Noi, Viet Nam',
      amenities: ['Hot tub, spa', 'Wifi: fast'],
    };

    expect(parseSearchParam(stringifySearchParam(params))).toEqual(params);
  });

  it('removes empty values while preserving false and zero', () => {
    expect(
      cleanSearchParamObject({ empty: '', list: [], enabled: false, count: 0, location: 'Hanoi' }),
    ).toEqual({ enabled: false, count: 0, location: 'Hanoi' });
  });

  it('handles URL-encoded and double-encoded shared links', () => {
    const raw = 'location:s:Hanoi,minAge:n:2';
    expect(parseSearchParam(encodeURIComponent(raw))).toEqual({ location: 'Hanoi', minAge: 2 });
    expect(parseSearchParam(decodeURIComponent(generateSearchQueryString({ location: 'Hanoi', minAge: 2 })))).toEqual({
      location: 'Hanoi',
      minAge: 2,
    });
  });

  it('rejects malformed managed values without throwing', () => {
    expect(parseSearchParam('%E0%A4%A')).toEqual({});
    expect(isManagedSearchParam('%E0%A4%A')).toBe(false);
  });
});
