import { Injectable } from '@nestjs/common';
import { CITIES } from './cities.data';
import type { GeocodingProvider, GeoPlace } from './geocoding.provider';

interface IndexedCity {
  place: GeoPlace;
  population: number;
  /** Folded name first, then folded aliases. */
  keys: string[];
}

/** Lower case, no accents (đ → d), single spaces: `Hà Nội` and `ha noi` fold alike. */
export function foldText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** DIS-110: the city catalog bundled with the API; no network, no paid geocoding. */
@Injectable()
export class BundledCitiesGeocodingProvider implements GeocodingProvider {
  private readonly cities: IndexedCity[] = CITIES.map(
    ([id, name, countryCode, lat, lng, population, aliases = []]) => ({
      place: { id, name, countryCode, lat, lng },
      population,
      keys: [name, ...aliases].map(foldText),
    }),
  );
  private readonly byId = new Map(this.cities.map((c) => [c.place.id, c.place]));

  async search(query: string, limit: number): Promise<GeoPlace[]> {
    const q = foldText(query);
    if (!q) return [];
    const squash = (s: string) => s.replace(/ /g, '');
    const scored: { city: IndexedCity; rank: number }[] = [];
    for (const city of this.cities) {
      // 0: name prefix, 1: alias or word prefix, 2: substring anywhere (spaces ignored: `hanoi` finds `ha noi`).
      let rank = -1;
      if (city.keys[0]!.startsWith(q) || squash(city.keys[0]!).startsWith(squash(q))) rank = 0;
      else if (
        city.keys.some(
          (k) =>
            k.startsWith(q) || squash(k).startsWith(squash(q)) || k.split(' ').some((w) => w.startsWith(q)),
        )
      )
        rank = 1;
      else if (city.keys.some((k) => squash(k).includes(squash(q)))) rank = 2;
      if (rank >= 0) scored.push({ city, rank });
    }
    scored.sort((a, b) => a.rank - b.rank || b.city.population - a.city.population);
    return scored.slice(0, limit).map((s) => s.city.place);
  }

  async get(placeId: string): Promise<GeoPlace | null> {
    return this.byId.get(placeId) ?? null;
  }

  async nearest(lat: number, lng: number, maxKm: number): Promise<GeoPlace | null> {
    let best: GeoPlace | null = null;
    let bestKm = maxKm;
    for (const { place } of this.cities) {
      const km = greatCircleKm(lat, lng, place.lat, place.lng);
      if (km <= bestKm) {
        best = place;
        bestKm = km;
      }
    }
    return best;
  }
}

function greatCircleKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
}
