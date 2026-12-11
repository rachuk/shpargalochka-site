import ServicesCatalog, { catalogMetadata } from '@/components/pages/ServicesCatalog';

export const metadata = catalogMetadata('ru');

export default function Page() {
  return <ServicesCatalog locale="ru" />;
}
