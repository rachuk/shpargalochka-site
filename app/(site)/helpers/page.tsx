import { ExpertsIndex, expertsMetadata } from '@/components/pages/ExpertsPages';

export const metadata = expertsMetadata('uk');

export default function Page() {
  return <ExpertsIndex locale="uk" />;
}
