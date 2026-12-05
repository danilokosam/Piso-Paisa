import type { Locale } from '../domain/shared/locale';

/**
 * Customer reviews for the home page.
 *
 * The entries marked `demo` are INVENTED, only to show the owner how the section looks. They
 * are rendered only by demo builds (fixture data, `DATA_SOURCE=fixtures`), like the sample
 * listings: a build with real data never shows them, so the site never presents made-up
 * reviews as real ones. Replace them with real reviews (with the customer's permission) and
 * set `demo: false`.
 */
export interface Testimonial {
  name: string;
  /** Short context, e.g. what they bought or rented and where. */
  detail: Record<Locale, string>;
  text: Record<Locale, string>;
  rating: 1 | 2 | 3 | 4 | 5;
  demo: boolean;
}

export const TESTIMONIALS: readonly Testimonial[] = [
  {
    name: 'Carolina M.',
    detail: { es: 'Compró en Envigado', en: 'Bought in Envigado' },
    text: {
      es: 'Las fotos eran exactamente como el apartamento. Nos respondieron el mismo día por WhatsApp y en dos semanas ya teníamos promesa de compraventa.',
      en: 'The photos were exactly like the apartment. They answered the same day on WhatsApp and two weeks later we had signed the purchase agreement.',
    },
    rating: 5,
    demo: true,
  },
  {
    name: 'Andrés F.',
    detail: { es: 'Arrienda en Laureles', en: 'Renting in Laureles' },
    text: {
      es: 'Buscaba algo cerca de la 70 y con parqueadero. Con los filtros lo encontré en minutos y la visita fue al día siguiente.',
      en: 'I was looking for something near La 70 with parking. With the filters I found it in minutes and visited the next day.',
    },
    rating: 5,
    demo: true,
  },
  {
    name: 'Luz Dary R.',
    detail: { es: 'Compró en Sabaneta', en: 'Bought in Sabaneta' },
    text: {
      es: 'Nos explicaron todo el proceso con paciencia, hasta los papeles de la notaría. Se nota que es un negocio familiar.',
      en: 'They explained the whole process patiently, even the notary paperwork. You can tell it is a family business.',
    },
    rating: 5,
    demo: true,
  },
  {
    name: 'Julián P.',
    detail: { es: 'Arrienda en El Poblado', en: 'Renting in El Poblado' },
    text: {
      es: 'Precio claro desde el principio, sin cobros sorpresa. Guardé tres favoritos y los comparé con mi esposa desde el celular.',
      en: 'A clear price from the start, no surprise fees. I saved three favourites and compared them with my wife on our phones.',
    },
    rating: 5,
    demo: true,
  },
  {
    name: 'Natalia G.',
    detail: { es: 'Compró en Rionegro', en: 'Bought in Rionegro' },
    text: {
      es: 'Queríamos salir de Medellín y nos recomendaron sectores tranquilos en el Oriente. Hoy vivimos cerca del aeropuerto y felices.',
      en: 'We wanted to leave Medellín and they suggested quiet areas in the East. Today we live near the airport and love it.',
    },
    rating: 5,
    demo: true,
  },
  {
    name: 'Mateo V.',
    detail: { es: 'Arrienda en Bello', en: 'Renting in Bello' },
    text: {
      es: 'Mi primer apartamento solo. Me ayudaron a entender el contrato y el estrato. Muy recomendados.',
      en: 'My first apartment on my own. They helped me understand the lease and the stratum. Highly recommended.',
    },
    rating: 4,
    demo: true,
  },
  {
    name: 'Gloria E.',
    detail: { es: 'Vendió en Itagüí', en: 'Sold in Itagüí' },
    text: {
      es: 'Publicaron mi apartamento con buenas fotos y en un mes ya tenía comprador. Siempre me mantuvieron al tanto.',
      en: 'They listed my apartment with good photos and within a month I had a buyer. They always kept me informed.',
    },
    rating: 5,
    demo: true,
  },
  {
    name: 'Santiago L.',
    detail: { es: 'Compró en La Estrella', en: 'Bought in La Estrella' },
    text: {
      es: 'La página es muy fácil de usar y la atención por WhatsApp es rapidísima. Encontramos justo lo que buscábamos.',
      en: 'The website is very easy to use and the WhatsApp replies are really fast. We found exactly what we were looking for.',
    },
    rating: 5,
    demo: true,
  },
];

/** Reviews a build may show: real ones always; invented ones only in demo builds. */
export function publishableTestimonials(
  all: readonly Testimonial[],
  demoBuild: boolean,
): Testimonial[] {
  return all.filter((t) => !t.demo || demoBuild);
}
