import { ExpertsIndex, expertsMetadata } from '@/components/pages/ExpertsPages';

export const metadata = expertsMetadata('ru');

export default function Page() {
  return <ExpertsIndex locale="ru" />;
}
