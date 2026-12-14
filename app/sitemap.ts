import type { MetadataRoute } from 'next';
import { getAllExperts, getWorkTypes, isIndexableExpert } from '@/lib/api';
import { listContent } from '@/lib/content';
import { listGuides } from '@/lib/guides';
import { lp, SITE, type Locale } from '@/lib/i18n';

type Entry = MetadataRoute.Sitemap[number];

/** One entry per language, each listing both versions (hreflang in the sitemap). */
function pair(path: string, opts: Partial<Entry> = {}, locales: Locale[] = ['uk', 'ru']): Entry[] {
  const languages = Object.fromEntries(locales.map(l => [l === 'uk' ? 'uk-UA' : 'ru-UA', `${SITE}${lp(l, path)}`]));
  if (locales.length > 1) languages['x-default'] = `${SITE}${lp('uk', path)}`;
  return locales.map(l => ({ url: `${SITE}${lp(l, path)}`, alternates: { languages }, ...opts }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [workTypes, servicesUk, servicesRu, combosUk, combosRu, guidesUk, guidesRu, experts] = await Promise.all([
    getWorkTypes().catch(() => []),
    listContent('services', 'uk'), listContent('services', 'ru'),
    listContent('combos', 'uk'), listContent('combos', 'ru'),
    listGuides('uk'), listGuides('ru'),
    getAllExperts().catch(() => []),
  ]);
  const both = (uk: string[], ru: string[]) => uk.filter(s => ru.includes(s));

  const pages: Entry[] = [
    ...pair('/', { changeFrequency: 'daily', priority: 1 }),
    ...pair('/services', { changeFrequency: 'weekly', priority: 0.9 }),
    ...pair('/prices', { changeFrequency: 'weekly', priority: 0.8 }),
    ...pair('/how-it-works', { changeFrequency: 'monthly', priority: 0.7 }),
    ...pair('/helpers', { changeFrequency: 'weekly', priority: 0.7 }),
    ...pair('/reviews', { changeFrequency: 'weekly', priority: 0.7 }),
    ...pair('/blog', { changeFrequency: 'weekly', priority: 0.7 }),
    ...pair('/about', { changeFrequency: 'monthly', priority: 0.4 }),
    ...pair('/contacts', { changeFrequency: 'monthly', priority: 0.4 }),
    ...pair('/privacy', { changeFrequency: 'yearly', priority: 0.2 }),
    ...pair('/terms', { changeFrequency: 'yearly', priority: 0.2 }),
    { url: `${SITE}/authors`, changeFrequency: 'monthly', priority: 0.5 },
  ];
  // Only pages with their own text are indexable; the rest carry noindex.
  const known = new Set(workTypes.map(w => w.slug));
  const services = both(servicesUk, servicesRu).filter(s => known.has(s))
    .flatMap(s => pair(`/services/${s}`, { changeFrequency: 'weekly', priority: 0.8 }));
  const combos = both(combosUk, combosRu).map(c => c.split('--'))
    .flatMap(([type, subject]) => pair(`/services/${type}/${subject}`, { changeFrequency: 'weekly', priority: 0.7 }));
  const ruGuides = new Set(guidesRu.map(g => g.slug));
  const guides = guidesUk.flatMap(g => pair(`/blog/${g.slug}`, { lastModified: g.date, changeFrequency: 'monthly', priority: 0.6 }, ruGuides.has(g.slug) ? ['uk', 'ru'] : ['uk']));
  const profiles = experts.filter(isIndexableExpert)
    .flatMap(e => pair(`/helpers/${e.slug}`, { changeFrequency: 'monthly', priority: 0.4 }));

  return [...pages, ...services, ...combos, ...guides, ...profiles];
}
