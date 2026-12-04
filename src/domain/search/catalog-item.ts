import type { Amenity } from '../apartment/amenities';
import type { Apartment } from '../apartment/schema';
import { isPublicStatus } from '../apartment/status';
import { findMunicipality, type SubregionId } from '../location/antioquia';
import { normalizeText } from '../shared/text';

/**
 * The compact shape embedded in the catalog page at build time (ADR 0006).
 * Only fields needed to filter, sort and render cards: no description, no address.
 */
export interface CatalogItem {
  id: string;
  slug: string;
  title: { es: string; en?: string | undefined };
  salePrice?: number | undefined;
  rentPrice?: number | undefined;
  municipalityId: string;
  subregionId: SubregionId;
  neighborhood: string;
  stratum: number;
  areaM2: number;
  bedrooms: number;
  bathrooms: number;
  parkingSpots: number;
  amenities: Amenity[];
  status: 'available' | 'reserved';
  publishedAt: string;
  /** Lowercase, accent-free text for instant search (BR-73). */
  searchText: string;
  coverImage?: { path: string; width: number; height: number } | undefined;
}

/** Projects a stored listing into a catalog item. Only public listings are allowed (BR-61). */
export function toCatalogItem(apartment: Apartment): CatalogItem {
  if (!isPublicStatus(apartment.status)) {
    throw new Error(`Listing ${apartment.id} is not public (status: ${apartment.status})`);
  }
  const municipality = findMunicipality(apartment.municipalityId);
  if (!municipality) throw new Error(`Unknown municipality: ${apartment.municipalityId}`);

  const cover = apartment.images[0];
  return {
    id: apartment.id,
    slug: apartment.slug,
    title: apartment.title,
    salePrice: apartment.salePrice,
    rentPrice: apartment.rentPrice,
    municipalityId: municipality.id,
    subregionId: municipality.subregionId,
    neighborhood: apartment.neighborhood,
    stratum: apartment.stratum,
    areaM2: apartment.areaM2,
    bedrooms: apartment.bedrooms,
    bathrooms: apartment.bathrooms,
    parkingSpots: apartment.parkingSpots,
    amenities: apartment.amenities,
    status: apartment.status as CatalogItem['status'],
    publishedAt: apartment.publishedAt ?? apartment.createdAt,
    searchText: normalizeText(
      [apartment.title.es, apartment.title.en, apartment.neighborhood, municipality.name]
        .filter(Boolean)
        .join(' '),
    ),
    coverImage: cover && { path: cover.path, width: cover.width, height: cover.height },
  };
}
