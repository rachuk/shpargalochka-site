import ReviewsPage, { reviewsMetadata } from '@/components/pages/ReviewsPage';

export const generateMetadata = ({ searchParams }: { searchParams: Promise<{ page?: string }> }) => reviewsMetadata('ru', searchParams);

export default function Page({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  return <ReviewsPage locale="ru" searchParams={searchParams} />;
}
