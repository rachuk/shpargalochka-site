import { getBlogPost, getBlogPosts, type BlogPost } from '@/lib/blog-data';
import { listContent, loadContent, type PageContent } from '@/lib/content';
import type { Locale } from '@/lib/i18n';

/** Guides (the blog): texts in content/guides, plus the old Ukrainian posts in
 *  lib/blog-data.ts until each is rewritten under the same slug. */
export interface GuideListItem { slug: string; title: string; description: string; date: string; category: string }

export type Guide = { kind: 'content'; content: PageContent } | { kind: 'legacy'; post: BlogPost };

export async function listGuides(locale: Locale): Promise<GuideListItem[]> {
  const slugs = await listContent('guides', locale);
  const items: GuideListItem[] = [];
  for (const slug of slugs) {
    const c = await loadContent('guides', slug, locale);
    if (c) items.push({ slug, title: c.h1 || c.title, description: c.description, date: c.date ?? '2026-12-11', category: c.category ?? '' });
  }
  if (locale === 'uk') {
    for (const p of getBlogPosts()) {
      if (!slugs.includes(p.slug)) items.push({ slug: p.slug, title: p.title, description: p.description, date: p.date, category: p.category });
    }
  }
  return items.sort((a, b) => b.date.localeCompare(a.date));
}

export async function getGuide(locale: Locale, slug: string): Promise<Guide | null> {
  const content = await loadContent('guides', slug, locale);
  if (content) return { kind: 'content', content };
  if (locale === 'uk') {
    const post = getBlogPost(slug);
    if (post) return { kind: 'legacy', post };
  }
  return null;
}

/** Slugs to prebuild: every guide in this language. */
export async function guideSlugs(locale: Locale): Promise<string[]> {
  return (await listGuides(locale)).map(g => g.slug);
}
