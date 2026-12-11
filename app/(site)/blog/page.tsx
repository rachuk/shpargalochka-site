import { GuidesIndex, guidesIndexMetadata } from '@/components/pages/GuidePages';

export const metadata = guidesIndexMetadata('uk');

export default function Page() {
  return <GuidesIndex locale="uk" />;
}
