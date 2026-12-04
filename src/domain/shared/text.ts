/**
 * Lowercases, removes diacritics and collapses whitespace, so that
 * "Medellín", "MEDELLIN" and "medellin" compare equal (BR-73).
 */
export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Turns any text into a URL-safe slug: `a-z`, `0-9` and single hyphens.
 * When `maxLength` is given, the slug is cut at a word boundary.
 */
export function slugify(value: string, maxLength = Number.POSITIVE_INFINITY): string {
  const slug = normalizeText(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  if (slug.length <= maxLength) return slug;

  const cut = slug.slice(0, maxLength + 1);
  const lastHyphen = cut.lastIndexOf('-');
  return (lastHyphen > 0 ? cut.slice(0, lastHyphen) : slug.slice(0, maxLength)).replace(/-+$/, '');
}
