/**
 * Visitor favourites (BR-78): a list of listing ids kept in the browser's localStorage.
 * Storage is untrusted (other scripts, older versions, manual edits): parsing never throws
 * and keeps only well-formed, unique ids, newest first, up to MAX_FAVORITES.
 */

export const FAVORITES_KEY = 'favorites';
export const MAX_FAVORITES = 200;

const LISTING_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function parseFavorites(raw: string | null): string[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const ids = data.filter((v): v is string => typeof v === 'string' && LISTING_ID.test(v));
  return [...new Set(ids)].slice(0, MAX_FAVORITES);
}

export function serializeFavorites(ids: readonly string[]): string {
  return JSON.stringify(ids.slice(0, MAX_FAVORITES));
}

/** Saves a listing (newest first) or, if it was saved, removes it. */
export function toggleFavorite(ids: readonly string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((x) => x !== id) : [id, ...ids].slice(0, MAX_FAVORITES);
}
