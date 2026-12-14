import { guideOg } from '@/components/pages/GuidePages';
import { OG_SIZE, ogImage } from '@/lib/og';

export const runtime = 'nodejs';
export const size = OG_SIZE;
export const contentType = 'image/png';
export const revalidate = 3600;
export const alt = 'Шпаргалочка';

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  return ogImage({ locale: 'uk', ...(await guideOg('uk', (await params).slug)) });
}
