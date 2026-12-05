import type { APIRoute } from 'astro';
import { alternatePaths } from '../i18n/routes';
import { loadSiteData } from '../infrastructure/site-data';
import { buildSitemap } from '../seo/sitemap';

/** Static sitemap with hreflang alternates; only public listings (BR-61). */
export const GET: APIRoute = async ({ site }) => {
  const { apartments, env } = await loadSiteData();
  const pages = [
    alternatePaths({ kind: 'home' }),
    alternatePaths({ kind: 'catalog' }),
    ...apartments.map((a) => alternatePaths({ kind: 'listing', slug: a.slug })),
  ];
  return new Response(buildSitemap(site?.toString() ?? env.siteUrl, pages), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
