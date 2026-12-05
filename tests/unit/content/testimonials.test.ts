import { describe, expect, it } from 'vitest';
import {
  publishableTestimonials,
  TESTIMONIALS,
  type Testimonial,
} from '../../../src/content/testimonials';

const review = (demo: boolean): Testimonial => ({
  name: demo ? 'Demo' : 'Real',
  detail: { es: 'x', en: 'x' },
  text: { es: 'x', en: 'x' },
  rating: 5,
  demo,
});

describe('home page reviews', () => {
  it('a build with real data never shows invented reviews', () => {
    expect(
      publishableTestimonials([review(true), review(false)], false).map((t) => t.name),
    ).toEqual(['Real']);
  });

  it('demo builds show the sample reviews too', () => {
    expect(publishableTestimonials([review(true), review(false)], true)).toHaveLength(2);
  });

  it('every review has both languages and a valid rating', () => {
    for (const t of TESTIMONIALS) {
      expect(t.text.es && t.text.en && t.detail.es && t.detail.en).toBeTruthy();
      expect(t.rating).toBeGreaterThanOrEqual(1);
      expect(t.rating).toBeLessThanOrEqual(5);
    }
  });
});
