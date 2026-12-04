import type { Apartment, ApartmentImage, CustomAttribute } from '../domain/apartment/schema';

/**
 * Admin form ⇄ domain input mapping. Pure functions (FormData is a web standard), so the
 * mapping is unit-tested; validation itself stays in the domain schema (BR-83).
 * Field names are the dotted domain paths, so validation errors map straight to fields.
 */

const TEXT_FIELDS = [
  'title.es',
  'title.en',
  'description.es',
  'description.en',
  'municipalityId',
  'neighborhood',
  'address',
  'status',
] as const;
const MONEY_FIELDS = ['salePrice', 'rentPrice', 'adminFee'] as const;
const INTEGER_FIELDS = ['stratum', 'bedrooms', 'parkingSpots', 'floor', 'yearBuilt'] as const;
const DECIMAL_FIELDS = ['areaM2', 'bathrooms', 'latitude', 'longitude'] as const;
const ATTRIBUTE_KEYS = ['labelEs', 'labelEn', 'valueEs', 'valueEn'] as const;

const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === 'string' ? value : '';
};

/** Blank → undefined; unparseable → the raw text, so the schema reports it on that field. */
function toNumber(raw: string, kind: 'money' | 'integer' | 'decimal'): number | string | undefined {
  const value = raw.trim();
  if (value === '') return undefined;
  let normalized = value;
  if (kind === 'money' && /^\d{1,3}([.,\s]\d{3})+$/.test(value)) {
    normalized = value.replace(/[.,\s]/g, ''); // 450.000.000 → 450000000
  } else if (kind === 'decimal') {
    normalized = value.replace(',', '.'); // 85,5 → 85.5
  }
  const number = Number(normalized);
  return Number.isFinite(number) ? number : value;
}

function setPath(target: Record<string, unknown>, path: string, value: unknown): void {
  const [head, tail] = path.split('.') as [string, string | undefined];
  if (tail === undefined) {
    if (value !== undefined) target[head] = value;
    return;
  }
  const nested = (target[head] ??= {}) as Record<string, unknown>;
  nested[tail] = value;
}

/** Builds the raw input for `ApartmentInputSchema` from the form and the photo list. */
export function formToInput(
  form: FormData,
  images: readonly ApartmentImage[],
): Record<string, unknown> {
  const input: Record<string, unknown> = {};

  for (const name of TEXT_FIELDS) setPath(input, name, text(form, name));
  for (const name of MONEY_FIELDS) setPath(input, name, toNumber(text(form, name), 'money'));
  for (const name of INTEGER_FIELDS) setPath(input, name, toNumber(text(form, name), 'integer'));
  for (const name of DECIMAL_FIELDS) setPath(input, name, toNumber(text(form, name), 'decimal'));

  input['showExactLocation'] = form.get('showExactLocation') === 'on';
  input['amenities'] = form.getAll('amenities').map(String);

  const columns = ATTRIBUTE_KEYS.map((key) => form.getAll(`customAttributes.${key}`).map(String));
  const rows = Math.max(...columns.map((c) => c.length));
  const attributes: Record<string, string>[] = [];
  for (let i = 0; i < rows; i++) {
    const row = Object.fromEntries(ATTRIBUTE_KEYS.map((key, k) => [key, columns[k]?.[i] ?? '']));
    if (Object.values(row).some((v) => v.trim() !== '')) attributes.push(row);
  }
  input['customAttributes'] = attributes;
  input['images'] = images.map((image) => ({ ...image }));
  return input;
}

export interface FormValues {
  /** Form field name → value (`string[]` for checkbox groups, boolean for single checkboxes). */
  fields: Record<string, string | string[] | boolean>;
  customAttributes: Record<(typeof ATTRIBUTE_KEYS)[number], string>[];
}

const str = (value: string | number | undefined) => (value === undefined ? '' : String(value));

/** Prefills the edit form from a stored listing. */
export function formValuesOf(apartment: Apartment): FormValues {
  return {
    fields: {
      'title.es': apartment.title.es,
      'title.en': str(apartment.title.en),
      'description.es': apartment.description.es,
      'description.en': str(apartment.description.en),
      salePrice: str(apartment.salePrice),
      rentPrice: str(apartment.rentPrice),
      adminFee: str(apartment.adminFee),
      municipalityId: apartment.municipalityId,
      neighborhood: apartment.neighborhood,
      address: str(apartment.address),
      showExactLocation: apartment.showExactLocation,
      latitude: str(apartment.latitude),
      longitude: str(apartment.longitude),
      stratum: str(apartment.stratum),
      areaM2: str(apartment.areaM2),
      bedrooms: str(apartment.bedrooms),
      bathrooms: str(apartment.bathrooms),
      parkingSpots: str(apartment.parkingSpots),
      floor: str(apartment.floor),
      yearBuilt: str(apartment.yearBuilt),
      amenities: [...apartment.amenities],
      status: apartment.status,
    },
    customAttributes: apartment.customAttributes.map((a: CustomAttribute) => ({
      labelEs: a.labelEs,
      labelEn: str(a.labelEn),
      valueEs: a.valueEs,
      valueEn: str(a.valueEn),
    })),
  };
}
