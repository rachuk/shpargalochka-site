import type { Metadata } from 'next';
import { ExpertProfilePage, expertMetadata } from '@/components/pages/ExpertsPages';

type Props = { params: Promise<{ slug: string }> };

// Profiles render on first visit and are cached; there are hundreds of experts.
export const revalidate = 3600;
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return expertMetadata('uk', (await params).slug);
}

export default async function Page({ params }: Props) {
  return <ExpertProfilePage locale="uk" slug={(await params).slug} />;
}
