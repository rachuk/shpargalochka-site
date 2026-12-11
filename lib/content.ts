import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import type { Locale } from '@/lib/i18n';

/** Page texts written for search (content/README.md describes the format). */
export interface PageContent {
  slug: string;
  locale: Locale;
  title: string;
  description: string;
  h1: string;
  lead: string;
  sections: { h2: string; body: string }[];
  faq: { q: string; a: string }[];
  keywords?: { primary: string; secondary: string[] };
  related?: string[];
  /** Guides only. */
  date?: string;
  category?: string;
}

export type ContentKind = 'services' | 'combos' | 'guides';
const ROOT = path.join(process.cwd(), 'content');

export async function loadContent(kind: ContentKind, slug: string, locale: Locale): Promise<PageContent | null> {
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  try {
    return JSON.parse(await readFile(path.join(ROOT, kind, `${slug}.${locale}.json`), 'utf8')) as PageContent;
  } catch {
    return null;
  }
}

/** Slugs that have a text in this language. */
export async function listContent(kind: ContentKind, locale: Locale): Promise<string[]> {
  const files = await readdir(path.join(ROOT, kind)).catch(() => [] as string[]);
  const suffix = `.${locale}.json`;
  return files.filter(f => f.endsWith(suffix)).map(f => f.slice(0, -suffix.length)).sort();
}
