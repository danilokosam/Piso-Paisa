import { describe, expect, it } from 'vitest';
import {
  findMunicipality,
  MUNICIPALITIES,
  MunicipalityIdSchema,
  SUBREGIONS,
  SubregionIdSchema,
} from '../../../src/domain/location/antioquia';
import { normalizeText, slugify } from '../../../src/domain/shared/text';

describe('Antioquia locations (BR-10)', () => {
  it('has the 9 official subregions', () => {
    expect(SUBREGIONS.map((s) => s.id)).toEqual([
      'valle-de-aburra',
      'bajo-cauca',
      'magdalena-medio',
      'nordeste',
      'norte',
      'occidente',
      'oriente',
      'suroeste',
      'uraba',
    ]);
  });

  it('has exactly 125 municipalities', () => {
    expect(MUNICIPALITIES).toHaveLength(125);
  });

  it.each([
    ['valle-de-aburra', 10],
    ['bajo-cauca', 6],
    ['magdalena-medio', 6],
    ['nordeste', 10],
    ['norte', 17],
    ['occidente', 19],
    ['oriente', 23],
    ['suroeste', 23],
    ['uraba', 11],
  ])('subregion %s has %i municipalities', (subregion, count) => {
    expect(MUNICIPALITIES.filter((m) => m.subregionId === subregion)).toHaveLength(count);
  });

  it('uses unique ids derived from the name', () => {
    const ids = MUNICIPALITIES.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const m of MUNICIPALITIES) expect(m.id).toBe(slugify(m.name));
  });

  it('has unique names even ignoring accents', () => {
    const names = MUNICIPALITIES.map((m) => normalizeText(m.name));
    expect(new Set(names).size).toBe(names.length);
  });

  it('finds a municipality by id', () => {
    expect(findMunicipality('itagui')).toEqual({
      id: 'itagui',
      name: 'Itagüí',
      subregionId: 'valle-de-aburra',
    });
    expect(findMunicipality('bogota')).toBeUndefined();
  });

  it('validates ids with Zod (free text is not accepted)', () => {
    expect(MunicipalityIdSchema.safeParse('medellin').success).toBe(true);
    expect(MunicipalityIdSchema.safeParse('Medellín').success).toBe(false);
    expect(MunicipalityIdSchema.safeParse('bogota').success).toBe(false);
    expect(SubregionIdSchema.safeParse('oriente').success).toBe(true);
    expect(SubregionIdSchema.safeParse('caribe').success).toBe(false);
  });
});
