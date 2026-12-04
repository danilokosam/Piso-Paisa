import type { APIRoute } from 'astro';

/** The admin area must never be indexed (BR-80). */
export const GET: APIRoute = ({ site }) => {
  const sitemap = new URL('/sitemap.xml', site).toString();
  return new Response(`User-agent: *\nAllow: /\nDisallow: /admin\n\nSitemap: ${sitemap}\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
