import { AboutPage, aboutMetadata } from '@/components/pages/InfoPages';

export const metadata = aboutMetadata('ru');

export default function Page() {
  return <AboutPage locale="ru" />;
}
