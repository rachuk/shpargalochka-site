import type { Metadata } from 'next';
import ServicePage, { serviceMetadata } from '@/components/pages/ServicePage';
import { listContent } from '@/lib/content';

type Props = { params: Promise<{ slug: string; subject: string }> };

export async function generateStaticParams() {
  return (await listContent('combos', 'uk')).map(c => {
    const [slug, subject] = c.split('--');
    return { slug, subject };
  });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, subject } = await params;
  return serviceMetadata('uk', slug, subject);
}

export default async function Page({ params }: Props) {
  const { slug, subject } = await params;
  return <ServicePage locale="uk" slug={slug} subject={subject} />;
}
