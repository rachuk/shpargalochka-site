import { PricesPage, pricesMetadata } from '@/components/pages/PricesAndHow';

export const metadata = pricesMetadata('ru');

export default function Page() {
  return <PricesPage locale="ru" />;
}
