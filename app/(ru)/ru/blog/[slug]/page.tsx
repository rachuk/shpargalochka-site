import type { Metadata } from 'next';
import { GuidePage, guideMetadata } from '@/components/pages/GuidePages';
import { guideSlugs } from '@/lib/guides';

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return (await guideSlugs('ru')).map(slug => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return guideMetadata('ru', (await params).slug);
}

export default async function Page({ params }: Props) {
  return <GuidePage locale="ru" slug={(await params).slug} />;
}
