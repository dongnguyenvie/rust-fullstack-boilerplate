/** A catalog city (DIS-110). `countryName` is resolved per locale by the caller. */
export interface GeoPlace {
  id: string;
  name: string;
  countryCode: string;
  lat: number;
  lng: number;
}

/**
 * DIS-110: place search for Passport. The bundled city list is the only
 * implementation; a hosted geocoder can replace it behind this token.
 */
export const GEOCODING_PROVIDER = Symbol('GEOCODING_PROVIDER');

export interface GeocodingProvider {
  /** Best matches for free text, at most `limit`. */
  search(query: string, limit: number): Promise<GeoPlace[]>;
  get(placeId: string): Promise<GeoPlace | null>;
  /** The nearest place within `maxKm` of a point, or null. */
  nearest(lat: number, lng: number, maxKm: number): Promise<GeoPlace | null>;
}
