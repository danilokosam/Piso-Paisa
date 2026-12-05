import type { Locale } from '../domain/shared/locale';

/**
 * Frequently asked questions on the home page.
 *
 * SAMPLE TEXTS: typical questions for a real-estate business in Antioquia, written generically
 * so they promise nothing specific (no fees, no deadlines). The owner reviews and replaces the
 * answers with the real information of the business before launch.
 */
export interface Faq {
  question: Record<Locale, string>;
  answer: Record<Locale, string>;
}

export const FAQS: readonly Faq[] = [
  {
    question: {
      es: '¿Cobran comisión al comprador o al arrendatario?',
      en: 'Do you charge the buyer or the tenant a commission?',
    },
    answer: {
      es: 'Depende de cada inmueble y de lo acordado con el propietario. Te lo decimos con claridad desde el primer mensaje, antes de cualquier visita, para que no haya cobros sorpresa.',
      en: 'It depends on each property and on what was agreed with the owner. We tell you clearly in the first message, before any visit, so there are no surprise fees.',
    },
  },
  {
    question: {
      es: '¿Qué documentos necesito para arrendar?',
      en: 'What documents do I need to rent?',
    },
    answer: {
      es: 'Por lo general: copia de la cédula, soportes de ingresos (certificado laboral, extractos o declaración de renta) y un codeudor o una póliza de arrendamiento. Te confirmamos la lista exacta según el apartamento.',
      en: 'Usually: a copy of your ID, proof of income (employment letter, bank statements or tax return) and a co-signer or a rental guarantee policy. We confirm the exact list for each apartment.',
    },
  },
  {
    question: {
      es: '¿Puedo visitar el apartamento antes de decidir?',
      en: 'Can I visit the apartment before deciding?',
    },
    answer: {
      es: 'Claro. Escríbenos por WhatsApp desde el apartamento que te interesa y acordamos el día y la hora. Si estás fuera de la ciudad, también podemos hacer una videollamada.',
      en: 'Of course. Message us on WhatsApp from the apartment you like and we will agree on a day and time. If you are out of town, we can also do a video call.',
    },
  },
  {
    question: {
      es: '¿Me ayudan con el crédito hipotecario o el leasing habitacional?',
      en: 'Can you help me with a mortgage or housing leasing?',
    },
    answer: {
      es: 'Te orientamos sobre los pasos y los documentos que suele pedir el banco, y coordinamos los tiempos con el vendedor. La aprobación del crédito la decide siempre la entidad financiera.',
      en: 'We guide you through the steps and the documents banks usually ask for, and coordinate the timing with the seller. The loan is always approved by the bank.',
    },
  },
  {
    question: {
      es: '¿Qué es el estrato y por qué importa?',
      en: 'What is the "estrato" and why does it matter?',
    },
    answer: {
      es: 'Es la clasificación socioeconómica de la vivienda en Colombia, del 1 al 6. Influye en el valor de los servicios públicos y, a menudo, en el entorno del barrio. Puedes filtrar los apartamentos por estrato en el catálogo.',
      en: 'It is the socio-economic classification of housing in Colombia, from 1 to 6. It affects utility bills and often the character of the neighborhood. You can filter apartments by stratum in the catalog.',
    },
  },
  {
    question: {
      es: '¿Qué incluye la cuota de administración?',
      en: 'What does the building fee cover?',
    },
    answer: {
      es: 'Cubre el mantenimiento de las zonas comunes del edificio o la unidad: portería, aseo, ascensores y, según el conjunto, piscina o gimnasio. Cuando el apartamento la tiene, aparece en su ficha.',
      en: 'It covers the upkeep of the shared areas of the building: doorman, cleaning, elevators and, depending on the complex, pool or gym. When an apartment has one, it is shown on its page.',
    },
  },
  {
    question: {
      es: '¿Cuánto tarda el proceso de compra?',
      en: 'How long does buying take?',
    },
    answer: {
      es: 'Depende de la forma de pago. Normalmente se firma una promesa de compraventa, luego la escritura en notaría y por último el registro. Te acompañamos en cada paso y te avisamos qué sigue.',
      en: 'It depends on how you pay. Usually there is a purchase agreement, then the deed at a notary and finally the registration. We walk you through every step and tell you what comes next.',
    },
  },
  {
    question: {
      es: '¿Puedo vender o arrendar mi apartamento con ustedes?',
      en: 'Can I sell or rent out my apartment with you?',
    },
    answer: {
      es: 'Sí. Escríbenos con la ubicación y algunas fotos; visitamos el inmueble, te damos una recomendación de precio y lo publicamos aquí con buenas fotos.',
      en: 'Yes. Send us the location and a few photos; we visit the property, suggest a price and list it here with good photos.',
    },
  },
];
