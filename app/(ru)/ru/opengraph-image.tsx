import { OG_SIZE, ogImage } from '@/lib/og';

export const runtime = 'nodejs';
export const size = OG_SIZE;
export const contentType = 'image/png';
export const alt = 'Шпаргалочка';

export default function Image() {
  return ogImage({ locale: 'ru' });
}
