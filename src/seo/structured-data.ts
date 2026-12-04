import type { Apartment } from '../domain/apartment/schema';
import { findMunicipality } from '../domain/location/antioquia';
import type { Locale } from '../domain/shared/locale';
import { localizedText } from '../i18n/translate';

/** Characters that must never appear raw inside an inline `<script>` element. */
const UNSAFE_IN_SCRIPT = new RegExp(`[<>&${String.fromCharCode(0x2028, 0x2029)}]`, 'g');
const unicodeEscape = (char: string) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`;

/**
 * JSON safe to embed inside `<script type="application/json">` or JSON-LD:
 * `<`, `>`, `&` and line separators are escaped, so listing text can never close
 * the script element or inject markup (defense in depth on top of the CSP).
 */
export function safeJson(value: unknown): string {
  return JSON.stringify(value).replace(UNSAFE_IN_SCRIPT, unicodeEscape);
}

const SELL = 'http://purl.org/goodrelations/v1#Sell';
const LEASE = 'http://purl.org/goodrelations/v1#LeaseOut';

/**
 * schema.org `RealEstateListing` for a listing detail page (SEO).
 * Only the public area is included unless the exact location is public (BR-12, BR-14).
 */
export function listingJsonLd(
  apartment: Apartment,
  { locale, url, imageUrls }: { locale: Locale; url: string; imageUrls: string[] },
) {
  const municipality = findMunicipality(apartment.municipalityId)?.name ?? '';
  const availability =
    apartment.status === 'reserved'
      ? 'https://schema.org/LimitedAvailability'
      : 'https://schema.org/InStock';

  const offer = (price: number, businessFunction: string) => ({
    '@type': 'Offer',
    price,
    priceCurrency: 'COP',
    availability,
    businessFunction,
  });

  const offers = [
    ...(apartment.salePrice === undefined ? [] : [offer(apartment.salePrice, SELL)]),
    ...(apartment.rentPrice === undefined ? [] : [offer(apartment.rentPrice, LEASE)]),
  ];

  const exact = apartment.showExactLocation;
  return {
    '@context': 'https://schema.org',
    '@type': 'RealEstateListing',
    name: localizedText(apartment.title, locale),
    description: localizedText(apartment.description, locale),
    url,
    inLanguage: locale === 'es' ? 'es-CO' : 'en',
    datePosted: apartment.publishedAt ?? apartment.createdAt,
    image: imageUrls,
    offers,
    about: {
      '@type': 'Apartment',
      numberOfRooms: apartment.bedrooms,
      numberOfBedrooms: apartment.bedrooms,
      numberOfBathroomsTotal: apartment.bathrooms,
      floorSize: { '@type': 'QuantitativeValue', value: apartment.areaM2, unitCode: 'MTK' },
      address: {
        '@type': 'PostalAddress',
        ...(exact && apartment.address ? { streetAddress: apartment.address } : {}),
        addressLocality: municipality,
        addressRegion: 'Antioquia',
        addressCountry: 'CO',
      },
      ...(exact && apartment.latitude !== undefined && apartment.longitude !== undefined
        ? {
            geo: {
              '@type': 'GeoCoordinates',
              latitude: apartment.latitude,
              longitude: apartment.longitude,
            },
          }
        : {}),
    },
  };
}
