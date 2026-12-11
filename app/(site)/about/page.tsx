import { AboutPage, aboutMetadata } from '@/components/pages/InfoPages';

export const metadata = aboutMetadata('uk');

export default function Page() {
  return <AboutPage locale="uk" />;
}
