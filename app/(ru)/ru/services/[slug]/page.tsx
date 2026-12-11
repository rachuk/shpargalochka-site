import type { Metadata } from 'next';
import ServicePage, { serviceMetadata } from '@/components/pages/ServicePage';
import { getWorkTypes } from '@/lib/api';

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  const workTypes = await getWorkTypes().catch(() => []);
  return workTypes.map(w => ({ slug: w.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return serviceMetadata('ru', (await params).slug);
}

export default async function Page({ params }: Props) {
  return <ServicePage locale="ru" slug={(await params).slug} />;
}
