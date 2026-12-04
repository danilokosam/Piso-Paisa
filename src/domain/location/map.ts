import { findMunicipality } from './antioquia';

export interface MapLocation {
  municipalityId: string;
  neighborhood: string;
  showExactLocation: boolean;
  address?: string | undefined;
  latitude?: number | undefined;
  longitude?: number | undefined;
}

const EMBED_BASE = 'https://www.google.com/maps';

/**
 * Builds the keyless Google Maps embed URL for a listing (BR-14, ADR 0015).
 *
 * Privacy first: unless `showExactLocation` is true, only the neighborhood and
 * municipality are used, even if an address or coordinates are stored.
 * The query is URL-encoded by `URLSearchParams`, so it cannot inject attributes.
 */
export function buildMapEmbedUrl(location: MapLocation): string {
  const municipality = findMunicipality(location.municipalityId);
  if (!municipality) throw new Error(`Unknown municipality: ${location.municipalityId}`);

  const area = `${location.neighborhood}, ${municipality.name}, Antioquia, Colombia`;
  let query = area;

  if (location.showExactLocation) {
    if (location.latitude !== undefined && location.longitude !== undefined) {
      query = `${location.latitude},${location.longitude}`;
    } else if (location.address !== undefined) {
      query = `${location.address}, ${area}`;
    }
  }

  const params = new URLSearchParams({ q: query, output: 'embed' });
  return `${EMBED_BASE}?${params.toString()}`;
}
