import { describe, expect, it } from 'vitest';
import { FAQS } from '../../../src/content/faq';

describe('home page FAQ', () => {
  it('has questions in both languages, each with an answer', () => {
    expect(FAQS.length).toBeGreaterThanOrEqual(6);
    for (const faq of FAQS) {
      for (const locale of ['es', 'en'] as const) {
        expect(faq.question[locale].trim()).toMatch(/\?$/);
        expect(faq.answer[locale].trim().length).toBeGreaterThan(40);
      }
    }
  });

  it('never repeats a question', () => {
    const questions = FAQS.map((f) => f.question.es);
    expect(new Set(questions).size).toBe(questions.length);
  });
});
