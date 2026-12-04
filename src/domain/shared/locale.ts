import { z } from 'zod';

/** Languages of the public site (BR-40). Spanish is the default. */
export const LOCALES = ['es', 'en'] as const;
export const DEFAULT_LOCALE = 'es';

export const LocaleSchema = z.enum(LOCALES);
export type Locale = z.infer<typeof LocaleSchema>;
