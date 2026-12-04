import type { z } from 'zod';

/** Field path (e.g. `title.es`, `images.0`, `_` for the whole form) → i18n error key. */
export type FieldErrors = Record<string, string>;

/** Domain rules already use i18n keys as messages (e.g. `apartment.priceRequired`). */
const I18N_KEY = /^[a-z]+\.[a-zA-Z]+$/;

/**
 * Translates a Zod issue into a stable i18n key. Zod's own messages are technical English
 * ("Too small: expected string to have >=2 characters"), never shown to the administrator.
 */
export function issueKey(issue: z.core.$ZodIssue): string {
  switch (issue.code) {
    case 'custom':
      return I18N_KEY.test(issue.message) ? issue.message : 'field.invalid';
    case 'invalid_type':
      if (/received undefined$/.test(issue.message)) return 'field.required';
      if (issue.expected === 'int' && /received number$/.test(issue.message)) {
        return 'field.wholeNumber';
      }
      return 'field.invalid';
    case 'too_small':
      if (issue.origin === 'string') return 'field.tooShort';
      if (issue.origin === 'array' || issue.origin === 'set') return 'field.tooFew';
      return 'field.tooSmall';
    case 'too_big':
      if (issue.origin === 'string') return 'field.tooLong';
      if (issue.origin === 'array' || issue.origin === 'set') return 'field.tooMany';
      return 'field.tooBig';
    case 'unrecognized_keys':
      return 'field.unknown';
    default:
      return I18N_KEY.test(issue.message) ? issue.message : 'field.invalid';
  }
}

/** First error per field, keyed by dotted path. */
export function fieldErrorsOf(error: z.ZodError): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.map(String).join('.') || '_';
    errors[key] ??= issueKey(issue);
  }
  return errors;
}
