import { GuidesIndex, guidesIndexMetadata } from '@/components/pages/GuidePages';

export const metadata = guidesIndexMetadata('ru');

export default function Page() {
  return <GuidesIndex locale="ru" />;
}
