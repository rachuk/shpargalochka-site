import ServicesCatalog, { catalogMetadata } from '@/components/pages/ServicesCatalog';

export const metadata = catalogMetadata('uk');

export default function Page() {
  return <ServicesCatalog locale="uk" />;
}
