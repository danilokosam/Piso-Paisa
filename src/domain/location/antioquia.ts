// zod/mini: this module ships to the browser with the catalog filters (M8 bundle budget).
import * as z from 'zod/mini';
import { slugify } from '../shared/text';

/**
 * The 125 municipalities of the department of Antioquia, grouped by its 9 subregions (BR-10).
 * Ids are slugs of the official names and are stored in the database, so they must never change.
 */

export const SUBREGIONS = [
  { id: 'valle-de-aburra', name: 'Valle de Aburrá' },
  { id: 'bajo-cauca', name: 'Bajo Cauca' },
  { id: 'magdalena-medio', name: 'Magdalena Medio' },
  { id: 'nordeste', name: 'Nordeste' },
  { id: 'norte', name: 'Norte' },
  { id: 'occidente', name: 'Occidente' },
  { id: 'oriente', name: 'Oriente' },
  { id: 'suroeste', name: 'Suroeste' },
  { id: 'uraba', name: 'Urabá' },
] as const;

export type SubregionId = (typeof SUBREGIONS)[number]['id'];

const MUNICIPALITY_NAMES: Record<SubregionId, readonly string[]> = {
  'valle-de-aburra': [
    'Barbosa',
    'Bello',
    'Caldas',
    'Copacabana',
    'Envigado',
    'Girardota',
    'Itagüí',
    'La Estrella',
    'Medellín',
    'Sabaneta',
  ],
  'bajo-cauca': ['Cáceres', 'Caucasia', 'El Bagre', 'Nechí', 'Tarazá', 'Zaragoza'],
  'magdalena-medio': [
    'Caracolí',
    'Maceo',
    'Puerto Berrío',
    'Puerto Nare',
    'Puerto Triunfo',
    'Yondó',
  ],
  nordeste: [
    'Amalfi',
    'Anorí',
    'Cisneros',
    'Remedios',
    'San Roque',
    'Santo Domingo',
    'Segovia',
    'Vegachí',
    'Yalí',
    'Yolombó',
  ],
  norte: [
    'Angostura',
    'Belmira',
    'Briceño',
    'Campamento',
    'Carolina del Príncipe',
    'Donmatías',
    'Entrerríos',
    'Gómez Plata',
    'Guadalupe',
    'Ituango',
    'San Andrés de Cuerquia',
    'San José de la Montaña',
    'San Pedro de los Milagros',
    'Santa Rosa de Osos',
    'Toledo',
    'Valdivia',
    'Yarumal',
  ],
  occidente: [
    'Abriaquí',
    'Anzá',
    'Armenia',
    'Buriticá',
    'Caicedo',
    'Cañasgordas',
    'Dabeiba',
    'Ebéjico',
    'Frontino',
    'Giraldo',
    'Heliconia',
    'Liborina',
    'Olaya',
    'Peque',
    'Sabanalarga',
    'San Jerónimo',
    'Santa Fe de Antioquia',
    'Sopetrán',
    'Uramita',
  ],
  oriente: [
    'Abejorral',
    'Alejandría',
    'Argelia',
    'Cocorná',
    'Concepción',
    'El Carmen de Viboral',
    'El Peñol',
    'El Retiro',
    'El Santuario',
    'Granada',
    'Guarne',
    'Guatapé',
    'La Ceja',
    'La Unión',
    'Marinilla',
    'Nariño',
    'Rionegro',
    'San Carlos',
    'San Francisco',
    'San Luis',
    'San Rafael',
    'San Vicente Ferrer',
    'Sonsón',
  ],
  suroeste: [
    'Amagá',
    'Andes',
    'Angelópolis',
    'Betania',
    'Betulia',
    'Caramanta',
    'Ciudad Bolívar',
    'Concordia',
    'Fredonia',
    'Hispania',
    'Jardín',
    'Jericó',
    'La Pintada',
    'Montebello',
    'Pueblorrico',
    'Salgar',
    'Santa Bárbara',
    'Támesis',
    'Tarso',
    'Titiribí',
    'Urrao',
    'Valparaíso',
    'Venecia',
  ],
  uraba: [
    'Apartadó',
    'Arboletes',
    'Carepa',
    'Chigorodó',
    'Murindó',
    'Mutatá',
    'Necoclí',
    'San Juan de Urabá',
    'San Pedro de Urabá',
    'Turbo',
    'Vigía del Fuerte',
  ],
};

export interface Municipality {
  readonly id: string;
  readonly name: string;
  readonly subregionId: SubregionId;
}

export const MUNICIPALITIES: readonly Municipality[] = SUBREGIONS.flatMap(({ id: subregionId }) =>
  MUNICIPALITY_NAMES[subregionId].map((name) => ({ id: slugify(name), name, subregionId })),
);

const BY_ID = new Map(MUNICIPALITIES.map((m) => [m.id, m]));

export function findMunicipality(id: string): Municipality | undefined {
  return BY_ID.get(id);
}

export const SubregionIdSchema = z.enum(
  SUBREGIONS.map((s) => s.id) as [SubregionId, ...SubregionId[]],
);

export const MunicipalityIdSchema = z
  .string()
  .check(z.refine((id) => BY_ID.has(id), { error: 'location.unknownMunicipality' }));
