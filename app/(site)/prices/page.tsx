import { PricesPage, pricesMetadata } from '@/components/pages/PricesAndHow';

export const metadata = pricesMetadata('uk');

export default function Page() {
  return <PricesPage locale="uk" />;
}
